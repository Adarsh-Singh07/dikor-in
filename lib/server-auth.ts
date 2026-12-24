import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAME, verifySession } from "./auth";
import { db, publicUser } from "./store";

export async function getUserOptional() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const sess = await verifySession(token);
  if (!sess) return null;
  const user = await db.getUser(sess.userId);
  if (!user) return null;
  return publicUser(user);
}

export async function requireUser(role?: "customer" | "admin") {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  const sess = await verifySession(token);
  const user = sess ? await db.getUser(sess.userId) : undefined;
  if (!user || user.role!==sess?.role) redirect(role === "admin" ? "/auth?mode=admin" : "/auth");
  if (role && user.role !== role) redirect(user.role === "admin" ? "/admin" : "/dashboard");
  return publicUser(user);
}
