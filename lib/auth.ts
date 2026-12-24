import { randomBytes, createHash } from "node:crypto";
import { getPgPool } from "./pg";
import type { Role } from "./store";

export const COOKIE_NAME = "dikor_session";
const MAX_AGE = 7 * 24 * 3600;
type Session = { userId: string; role: Role; exp: number };
const memory = ((globalThis as any).__dikorSessions ??= new Map<string,Session>()) as Map<string,Session>;
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function signSession(userId: string, role: Role) {
  const token = randomBytes(32).toString("base64url");
  const exp = Date.now() + 1000 * (role === "admin" ? 8 * 3600 : MAX_AGE);
  const pool = getPgPool();
  if (pool) await pool.query(
    "insert into dikor_private.sessions(digest,user_id,role,expires_at) values ($1,$2,$3,$4)",
    [digest(token),userId,role,new Date(exp)]);
  else memory.set(digest(token),{userId,role,exp});
  return token;
}

export async function verifySession(token?: string | null): Promise<Session | null> {
  if (!token || token.length !== 43) return null;
  const pool = getPgPool();
  if (!pool) {
    const s = memory.get(digest(token));
    return s && s.exp>Date.now() ? s : null;
  }
  const result = await pool.query(
    'select s.user_id as "userId",s.role,extract(epoch from expires_at)*1000 as exp from dikor_private.sessions s join users u on s.user_id=u.id and s.role=u.role where digest=$1 and expires_at>now()',
    [digest(token)]);
  return result.rows[0] || null;
}

export async function revokeSession(token?: string, userId?: string) {
  const pool=getPgPool();
  if (pool) await pool.query("delete from dikor_private.sessions where digest=$1 or user_id=$2",[digest(token||""),userId||null]);
  else for (const [key,value] of memory) if(key===digest(token||"") || value.userId===userId) memory.delete(key);
}

export function sessionCookie(token: string) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return COOKIE_NAME+"="+token+"; Path=/; HttpOnly; SameSite=Lax"+secure+"; Max-Age="+(token ? MAX_AGE : 0);
}
export const clearSessionCookie=()=>sessionCookie("");
