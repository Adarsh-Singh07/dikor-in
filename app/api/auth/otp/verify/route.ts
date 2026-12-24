import { limitRequest } from "@/lib/rate-limit";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { dikorDB } from "@/lib/db";
import { publicUser } from "@/lib/store";
import { hashPassword, verifyPassword } from "@/lib/crypto-auth";
import { signSession, sessionCookie } from "@/lib/auth";
import { err } from "@/lib/api-lib";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ATTEMPTS = 5;

function defaultNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Customer";
  const cleaned = local.replace(/[._-]+/g, " ").trim();
  if (!cleaned) return "DIKOR Customer";
  return cleaned
    .split(/\s+/)
    .slice(0, 3)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const quota = await limitRequest(req,"auth/otp/verify",16,600,email);
  if (quota) return quota;

  const code = typeof body?.code === "string" ? body.code.trim().replace(/\s+/g, "") : "";
  const providedName = typeof body?.name === "string" ? body.name.trim() : "";

  if (!email || !EMAIL_RE.test(email)) {
    return err("Please enter a valid email address.", 400);
  }
  if (!/^\d{6}$/.test(code)) {
    return err("Please enter the 6-digit verification code.", 400);
  }

  const record = await dikorDB.getOtp(email);
  if (!record) {
    return err("Verification code not found or expired. Please request a new code.", 400);
  }

  if (Date.now() > record.expiresAt) {
    await dikorDB.deleteOtp(email);
    return err("Verification code has expired. Please request a new code.", 400);
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    await dikorDB.deleteOtp(email);
    return err("Too many incorrect attempts. Please request a new verification code.", 429);
  }

  const matches = verifyPassword(code, record.codeHash);
  if (!matches) {
    const attempts = await dikorDB.incrementOtpAttempts(email);
    if (attempts >= MAX_ATTEMPTS) {
      await dikorDB.deleteOtp(email);
      return err("Too many incorrect attempts. Please request a new verification code.", 429);
    }
    const remaining = MAX_ATTEMPTS - attempts;
    return err(`Invalid verification code (${remaining} ${remaining === 1 ? "attempt" : "attempts"} remaining).`, 401);
  }

  if(!await dikorDB.consumeOtp(email,record.codeHash)) return err("Code already used. Request another.",401);

  let user = await dikorDB.findUserByEmail(email);
  if (!user) {
    user = await dikorDB.createUser({
      name: (providedName || defaultNameFromEmail(email)).slice(0, 80),
      email,
      password: hashPassword(crypto.randomUUID()),
      role: "customer",
    });
  }

  if(user.role==="admin") return err("Use Studio admin sign in.",403);
  await dikorDB.claimGuestOrders(user.id, user.email, user.phone);

  const token = await signSession(user.id, user.role);
  const res = NextResponse.json({ user: publicUser(user) });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
