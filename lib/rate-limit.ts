/**
 * Small in-process fixed-window limiter.
 *
 * Vercel gives each function instance its own memory, so this is a speed bump
 * rather than a hard quota. It stops a single scripted client from minting
 * hundreds of signed upload URLs in a burst, which is enough to protect a 1 GB
 * storage bucket without adding a paid rate-limit service.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_TRACKED_KEYS = 5000;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    if (buckets.size > MAX_TRACKED_KEYS) {
      for (const [k, b] of buckets) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, remaining: limit - existing.count, retryAfterSeconds: 0 };
}

export function clientIpFrom(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

import { createHash } from "node:crypto";
import { getPgPool } from "./pg";

export async function limitRequest(req: Request, scope: string, max: number, seconds: number, account?:string) {
  const pool = getPgPool();
  const ip = req.headers.get("x-vercel-forwarded-for") || clientIpFrom(req.headers);
  const keys = [scope+":ip:"+ip];
  if(account) keys.push(scope+":account:"+account);
  for (const key of keys) {
    const id=createHash("sha256").update(key).digest("hex");
    const allowed=pool ? (await pool.query(
      `insert into dikor_private.limits as l (scope,hits,resets)
       values($1,1,now()+make_interval(secs=>$2))
       on conflict(scope) do update set
       hits=case when l.resets<=now() then 1 else l.hits+1 end,
       resets=case when l.resets<=now() then excluded.resets else l.resets end returning hits`,
      [id,seconds])).rows[0].hits <= max : rateLimit(id,max,seconds*1000).allowed;
    if(!allowed) return Response.json({error:"Too many requests. Please wait and try again."},{status:429,headers:{"Retry-After":String(seconds)}});
  }
  return null;
}
