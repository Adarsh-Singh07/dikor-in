// CloudFront may forward the compute host instead of the public hostname.
// Only these exact HTTPS origins may differ from Host. Do not trust forwarded headers.
const storefronts = new Set(["https://dikor.in", "https://www.dikor.in"]);

export function validWriteOrigin(headers: Headers, hasSession: boolean): boolean {
  const site = headers.get("sec-fetch-site");
  if (site === "cross-site") return false;
  const origin = headers.get("origin");
  if (origin === null) return !hasSession || site === "same-origin";
  const host = headers.get("host");
  if (host && origin === "https://" + host) return true;
  if (storefronts.has(origin)) return site === null || site === "same-origin";
  return !!host && origin === "http://" + host &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    (process.env.NODE_ENV !== "production" || process.env.DIKOR_LOCAL_TEST === "1");
}
