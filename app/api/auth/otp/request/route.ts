import { limitRequest } from "@/lib/rate-limit";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dikorDB } from "@/lib/db";
import { hashPassword } from "@/lib/crypto-auth";
import { sendOtpEmail } from "@/lib/email";
import { err } from "@/lib/api-lib";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COOLDOWN_MS = 45_000;
const EXPIRY_MS = 10 * 60_000;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const rawEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const quota = await limitRequest(req,"auth/otp/request",6,600,rawEmail);
  if (quota) return quota;


  if (!rawEmail || !EMAIL_RE.test(rawEmail)) {
    return err("Please enter a valid email address.", 400);
  }

  const now = Date.now();
  const existing = await dikorDB.getOtp(rawEmail);

  if (existing && existing.lastSentAt > 0 && now - existing.lastSentAt < COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(1, Math.ceil((COOLDOWN_MS - (now - existing.lastSentAt)) / 1000));
    return NextResponse.json(
      {
        error: `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
        retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const codeHash = hashPassword(otp);
  const expiresAt = now + EXPIRY_MS;

  await dikorDB.upsertOtp(rawEmail, codeHash, expiresAt, now);

  const mailResult = await sendOtpEmail({
    to: rawEmail,
    otp,
    purpose: "sign in to your DIKOR account",
  });

  if (!mailResult.success || (mailResult.mock && process.env.NODE_ENV==="production" && (process.env.VERCEL || process.env.DIKOR_LOCAL_TEST!=="1"))) {
    // The code was never delivered, so drop it. Otherwise the 45 second
    // cooldown would lock the customer out of a code they never received.
    await dikorDB.deleteOtp(rawEmail).catch(() => undefined);

    const providerMessage = (mailResult.error || "").toLowerCase();
    const undeliverable =
      providerMessage.includes("invalid `to` field") ||
      providerMessage.includes("testing email address") ||
      providerMessage.includes("not a valid email");

    return err(
      undeliverable
        ? "That email address cannot receive messages. Please check it and try a different one."
        : "We could not send the verification code right now. Please try again in a moment.",
      502
    );
  }

  const responsePayload: Record<string, unknown> = {
    ok: true,
    cooldownSeconds: 45,
    expiresInSeconds: 600,
    delivery: mailResult.mock ? "mock" : "email",
  };

  if (process.env.NODE_ENV !== "production" && mailResult.mock) {
    responsePayload.devOtp = otp;
  }

  return NextResponse.json(responsePayload);
}
