import { NextRequest, NextResponse } from "next/server";
import { signSession, sessionCookie } from "@/lib/auth";
import { db, publicUser } from "@/lib/store";
import { err } from "@/lib/api-lib";
import { hashPassword } from "@/lib/crypto-auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!name || !email || !password) {
    return err("Name, email, and password are required.", 400);
  }
  if (!EMAIL_RE.test(email)) {
    return err("Enter a valid email address.", 400);
  }
  if (password.length < 4) {
    return err("Password must be at least 4 characters.", 400);
  }

  const existing = await db.findUserByEmail(email);
  if (existing) {
    return err("An account with this email already exists.", 409);
  }

  const hashedPassword = hashPassword(password);

  const user = await db.createUser(
    name,
    email,
    hashedPassword,
    phone || undefined
  );

  await db.claimGuestOrders(user.id, user.email, user.phone);

  const token = await signSession(user.id, user.role);
  const res = NextResponse.json({ user: publicUser(user) });
  res.headers.set("Set-Cookie", sessionCookie(token));
  return res;
}
