import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, revokeSession, clearSessionCookie } from "@/lib/auth";

export async function POST(req:NextRequest) {
  await revokeSession(req.cookies.get(COOKIE_NAME)?.value);
  const res = NextResponse.json({ ok: true });
  res.headers.set("Set-Cookie", clearSessionCookie());
  return res;
}
