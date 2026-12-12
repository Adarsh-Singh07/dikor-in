import { NextRequest, NextResponse } from "next/server";
import { signSession, sessionCookie } from "@/lib/auth";
import { db, publicUser } from "@/lib/store";
import { err } from "@/lib/api-lib";
import { verifyPassword } from "@/lib/crypto-auth";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const rawEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!rawEmail || !password) {
    return err("Email and password are required.", 400);
  }

  const user = await db.findUserByEmail(rawEmail);

  if (!user || !verifyPassword(password, user.password)) {
    return err("Invalid email or password.", 401);
  }

  await db.claimGuestOrders(user.id, user.email, user.phone);

  const token = await signSession(user.id, user.role);
  const res = NextResponse.json({ user: publicUser(user) });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
