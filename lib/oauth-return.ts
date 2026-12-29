// Normalize before checking the route so /shop/../auth cannot restart sign-in.
export function returnPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !/^\/(?!\/)/.test(value) || /[\\\r\n\t]/.test(value)) return fallback;
  try {
    const url = new URL(value, "https://dikor.in");
    const path = decodeURIComponent(url.pathname);
    if (url.origin !== "https://dikor.in" || /^\/\/|^\/(auth|api)(\/|$)/i.test(path) ||
        path.includes("\\") || /(?:access_token|refresh_token)=/i.test(value)) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
