import { limitRequest } from "@/lib/rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { signSession, sessionCookie } from "@/lib/auth";
import { db, publicUser } from "@/lib/store";
import { err } from "@/lib/api-lib";
import { randomInt } from "node:crypto";
import { sendOtpEmail } from "@/lib/email";
import { hashPassword, verifyPassword } from "@/lib/crypto-auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const rawEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const quota = await limitRequest(req,"auth/login",12,500,rawEmail);
  if (quota) return quota;

  const password = typeof body?.password === "string" ? body.password : "";

  if (!rawEmail || !password) {
    return err("Email and password are required.", 400);
  }

  const user = await db.findUserByEmail(rawEmail);

  if (!user || !user.email || user.role !== "admin" || !verifyPassword(password, user.password)) {
    return err("Invalid email or password.", 401);
  }

  const scope = "studio:"+user.id.toLowerCase();
  const now=Date.now();
  const record=await db.getOtp(scope);
  if (!body.code) {
    if (record && now-record.lastSentAt < 45000) return NextResponse.json({challenge:true});
    const otp=randomInt(100000,1000000).toString();
    await db.upsertOtp(scope,hashPassword(otp),now+300000,now);
    const delivery=await sendOtpEmail({to:user.email,otp,minutes:5,purpose:"sign in to DIKOR Studio"});
    const test = !process.env.VERCEL && process.env.DIKOR_LOCAL_TEST === "1" && delivery.mock;
    if (!delivery.success || (delivery.mock && !test)){
      await db.deleteOtp(scope);
      return err("Studio email delivery unavailable. Please contact support.",503);
    }
    return NextResponse.json({challenge:true,...(test?{devOtp:otp}:{})});
  }
  if (!record || record.expiresAt<=now || record.attempts>=5) return err("Code expired. Request a new one.",401);
  if (typeof body.code!=="string" || !/^\d{6}$/.test(body.code) || !verifyPassword(body.code,record.codeHash)) {
    await db.incrementOtpAttempts(scope);
    return err("Incorrect code. Check your email.",401);
  }
  if (!await db.consumeOtp(scope,record.codeHash)) return err("Code expired. Request a new one.",401);


  const token = await signSession(user.id, user.role);
  const res = NextResponse.json({ user: publicUser(user) });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
