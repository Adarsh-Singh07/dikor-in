import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/auth";
import { db, publicUser } from "@/lib/store";

export async function getSessionUser(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const sess = await verifySession(token);
  if (!sess) return null;
  const user = await db.getUser(sess.userId);
  if (!user || user.role!==sess.role) return null;
  return publicUser(user);
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function err(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}
