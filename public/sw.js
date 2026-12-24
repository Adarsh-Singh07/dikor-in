/* DIKOR service worker — cache-first for static assets, network-first for pages. */
const CACHE = "dikor-v3";
const STATIC_PATTERNS = ["/_next/static/", "/icon", "/apple-icon", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add("/")).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin!==self.location.origin) return;
  const url = new URL(request.url);
  if (url.search || request.headers.has("RSC") || /^\/(api|dashboard|admin|profile|auth|invoice|order)(\/|$)/.test(url.pathname)) return;
  if (STATIC_PATTERNS.some((p) => url.pathname.startsWith(p))) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((res) => {
        const copy = res.clone();
        if(res.ok && !/private|no-store/i.test(res.headers.get("cache-control")||"")) caches.open(CACHE).then((c) => c.put(request, copy));
        return res;
      }))
    );
    return;
  }
  if (/^\/(api|dashboard|admin|profile|auth|invoice|order)(\/|$)/.test(url.pathname) || request.headers.has("RSC")) return;
  event.respondWith(
    fetch(request)
      .then((res) => {
        const copy = res.clone();
        if(res.ok && !/private|no-store/i.test(res.headers.get("cache-control")||"")) caches.open(CACHE).then((c) => c.put(request, copy));
        return res;
      })
      .catch(() => caches.match(request).then((hit) => hit || caches.match("/")))
  );
});
