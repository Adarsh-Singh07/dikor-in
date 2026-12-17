# Full SEO Audit Report: dikor.in

**Date:** 2026-12-16
**Overall Score:** 69/100
**Industry / Stack:** E-commerce / Local Business (handmade pet keepsakes studio, Jalandhar, India) / Next.js 14.2.18 App Router on Vercel

**Scope of this audit**
- Live crawl of `https://dikor.in` (19 URLs, 0 crawl errors) — `raw/crawl-summary.json`, `raw/crawl-stdout.json`
- On-page HTML audit of 12 routes (title, meta description, H1/H2, canonical, robots meta, Open Graph/Twitter, JSON-LD) — live server-rendered HTML
- HTTP header & redirect probes (homepage, `www`, `http`, utility/private routes) — `raw/homepage-fetch.json`
- Discovery-file probes: `robots.txt`, `sitemap.xml`, `sitemap_index.xml`, `llms.txt`, `ai-catalog.json`, `.well-known/ai-catalog.json`, `.well-known/mcp-manifest.json` — `raw/sitemap.json`
- Schema scan — `raw/schema-home.json`; GEO/AI-readiness check — `raw/geo-check.json`
- Asset weight inventory (22 image assets) — `raw/asset-sizes.json`
- Lighthouse run 1 (mobile, 2026-12-16T16:07:50Z) and run 3 (desktop, 2026-12-16T16:08:27Z), `finalUrl=https://dikor.in/` — `raw/lighthouse/lh-run1.json`, `raw/lighthouse/lh-run3.json`
- Unthrottled performance trace (CPU 1x, no network throttling) via Chrome DevTools MCP
- Source review (read-only): `app/layout.tsx`, `next.config.mjs`, `vercel.json`, `app/manifest.ts`, `components/ui.tsx`, `lib/catalog.ts`, `lib/reviews.ts`, `tailwind.config.ts`

**Explicitly NOT measured (no data, not scored/not guessed):**
- CrUX field Core Web Vitals — API returned no data for this origin/page (`n/a`).
- PageSpeed Insights API — HTTP 429 during this session; lab data taken from local Lighthouse instead.
- Google Search Console / Bing Webmaster data (impressions, clicks, index coverage, crawl stats).
- Backlinks, referring domains, domain authority.
- Lighthouse **performance** category — the MCP lighthouse tool omitted the performance category from this run; Web Vitals evidence below comes from Lighthouse audits (`color-contrast`, CLS) + a manual performance trace, not the Lighthouse Perf score.
- `hreflang` — N/A (single-language English site; Lighthouse `hreflang` audit not applicable).

---

## Executive Summary

The DIKOR site is a well-built, fast-rendering Next.js storefront with excellent baseline lab hygiene (Lighthouse SEO 100, Best Practices 100, Agentic browsing 100, accessibility 96, CLS ~0, in-lab LCP 1.24 s). Its failures are **foundational discoverability and entity signals**, not speed-of-page bugs:

1. **No `robots.txt` and no `sitemap.xml`** — both return **404**. Crawlers get no directives and there is no sitemap to submit to Search Console.
2. **Zero canonical tags on every page** (0 across 19 crawled URLs, 12 on-page routes) while the site serves duplicate/query-variant URLs (`/` and empty-path, `/order?product=…` ×4, `?view=cart`, `/how-to-order?from=order`) — crawl-budget dilution and duplicate-content risk with no consolidation signal.
3. **Zero structured data (0 JSON-LD blocks)** on all 12 routes scanned — no Organization/LocalBusiness, no Product/Offer despite fixed prices (₹2,600 / ₹3,300), no FAQPage despite 6 Q&As in `lib/catalog.ts`, no BreadcrumbList, no Review markup.
4. **Private/utility routes are indexable** — `/auth`, `/profile`, `/order/payment-gateway`, `/dashboard/new`, `/invoice/demo` all return **200** with no `noindex` meta and no `X-Robots-Tag`.
5. **The 1.6 MB LCP hero PNG** (`dikor-dog-cutout.png`, 1,602.6 KB) is preloaded and rendered at 158×226 — no `next/image`, no `srcset`, no AVIF/WebP. 13 image assets exceed 140 KB (5.36 MB total).
6. **Content & templating:** 5 pages have **no `<h1>`** (contact + 4 policy pages, because the shared `SectionHeading` renders `<h2>`); `/how-to-order` and `/auth` server-render only a Suspense "Loading…" shell (no H1/content in SSR HTML); 4+ routes inherit the homepage 66-char title and 238-char meta description.
7. **Trust/security:** no CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, or Permissions-Policy headers; no `og:image` anywhere.

**Severity counts:** Critical **8** · High **14** · Medium **10** · Low **7**.

**Score:** 69/100 (mean of 9 measured categories; see breakdown).

**Bottom line:** Do not invest in content/links before the foundations exist. Shipping `robots.ts` + `sitemap.ts` + `metadataBase`/canonicals + `noindex` on private routes + JSON-LD is the highest-ROI work on the board and is roughly a day of engineering.

---

## Category Breakdown

| Category | Score | Deduction (weight × issues) | Status | Key Finding |
|---|---:|---:|---|---|
| Technical SEO | 49/100 | 51 | Critical | `robots.txt` 404, `sitemap.xml` 404, 0 canonicals on all pages, 5 pages missing H1, client-only `/how-to-order` & `/auth`, missing `metadataBase` |
| Sitemaps & Indexation | 70/100 | 30 | Needs Work | No sitemap file of any kind; no `robots.txt` Sitemap directive; private routes indexable; duplicate query URLs indexable |
| Structured Data (Schema) | 50/100 | 50 | Needs Work | 0 JSON-LD blocks site-wide — no Organization, LocalBusiness, Product, Offer, FAQPage, BreadcrumbList, Review |
| Content Quality (E-E-A-T) | 74/100 | 26 | Needs Work | 238-char meta description; default title/desc reused on ≥4 routes; 5 pages no H1; no About page (`/about` 404); two different support emails; no author/studio credibility schema |
| Core Web Vitals | 64/100 | 36 | Needs Work | Field (CrUX) data **not measured** — n/a. Lab trace: LCP 1.24 s, CLS 0.00; heavy 1.6 MB LCP PNG, 13 images >140 KB, CLS risk from unsized/mismatched hero aspect |
| AI Search (GEO/AEO) | 69/100 | 31 | Needs Work | No `llms.txt`, no `ai-catalog.json`, `.well-known/ai-catalog.json` 404, `.well-known/mcp-manifest.json` 404; no FAQ/entity structured data for passage extraction |
| Agentic Readiness | 83/100 | 17 | Good | Lighthouse `agentic-browsing` 100; gaps are private routes reachable with no robots signal and no machine-readable catalog |
| Images & Media | 75/100 | 25 | Good | 22 assets / 5.36 MB; `dikor-dog-cutout.png` 1,602.6 KB shown at 158×226; 0 `srcset`; 0 `next/image`; 0 AVIF; 2 preloads incl. the 1.6 MB PNG |
| Security & Headers | 87/100 | 13 | Good | HSTS present (max-age 63072000); **missing** CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy; `access-control-allow-origin: *` on HTML |

**Overall:** mean of the 9 measured categories = **69/100**.

---

## Detailed Findings & Evidence

Severity weights used: Critical −15, High −8, Medium −4, Low −1.

### CRITICAL (8)

#### C1. `robots.txt` returns 404 — no crawl directives at all
- **Evidence:** `GET https://dikor.in/robots.txt` → **404** (`raw/sitemap.json`). No `public/robots.txt` and no `app/robots.ts`/`robots.js` in source (`public/` contains only `favicon.svg` and `sw.js`). Lighthouse `robots-txt` audit returned `score: null` (informational) in both runs.
- **Impact:** Crawlers receive no allow/disallow rules, no sitemap location, and no host directive. You cannot tell Google/Bing to stay out of `/auth`, `/dashboard`, `/profile`, `/invoice`, `/admin`. Every crawl wastes budget on utility routes.
- **Fix:** Add `app/robots.ts` (Next.js App Router) returning allow `/` and disallow for private paths + `sitemap: "https://dikor.in/sitemap.xml"`.

#### C2. `sitemap.xml` (and all sitemap variants) return 404
- **Evidence:** `GET /sitemap.xml` → **404**; `GET /sitemap_index.xml` → **404** (`raw/sitemap.json`). No `app/sitemap.ts`/`sitemap.xml` in source.
- **Impact:** No authoritative list of canonical URLs for Search Console or other crawlers; new pages (policies, `/how-to-order`) have no discovery path; duplicate query URLs cannot be prioritised against a canonical set.
- **Fix:** Add `app/sitemap.ts` enumerating the 11 public routes (home, `/order`, `/how-to-order`, `/how-it-works`, `/gallery`, `/testimonials`, `/contact`, `/terms-and-conditions`, `/privacy-policy`, `/cookie-policy`, `/return-refund-policy`) with `lastModified`, exclude private + query variants.

#### C3. Zero canonical tags on every page
- **Evidence:** On-page audit of 12 routes (live HTML): `canonical` = **0/12** for `/`, `/gallery`, `/testimonials`, `/how-it-works`, `/order`, `/contact`, `/terms-and-conditions`, `/privacy-policy`, `/cookie-policy`, `/return-refund-policy`, `/how-to-order`, `/auth`. `app/layout.tsx` metadata has no `metadataBase` and no `alternates.canonical`. Lighthouse `canonical` audit: `score: null` (no canonical found).
- **Impact:** Duplicate/variant URLs are all live and indexable with identical content: `/` and empty-path; `/order?view=cart`; `/order?product=prod_dogs`, `?product=prod_cats`, `?product=prod_gifting`; `/how-to-order?from=order` (crawl: 19 URLs, 0 errors, all 200) — no signal tells Google which is authoritative.
- **Fix:** Set `metadataBase: new URL("https://dikor.in")` in `app/layout.tsx`, add `alternates: { canonical: "/…" }` per route metadata, add `canonical` for homepage `/`.

#### C4. Zero structured data anywhere
- **Evidence:** `raw/schema-home.json` → **0 JSON-LD blocks**; per-route scan of 12 routes → **0 JSON-LD** on every one, including `/`, `/order`, `/how-it-works`, `/contact`. Source contains no `application/ld+json` injection.
- **Impact:** No eligibility for rich results (Product/Offer price & availability, FAQ, Breadcrumb, LocalBusiness knowledge panel, Review stars). AI answer engines get no machine-readable entity to quote. You own the data: dog/cat keepsake 5-inch **₹2,600**, 6-inch **₹3,300** (INR) and 4 "Included Always" items (`lib/catalog.ts`), 6 FAQs (`FAQS` in `lib/catalog.ts`), studio in **Jalandhar, Punjab 144001, India**, WhatsApp **+91 98780 70123**, Instagram **@dikor_in**.
- **Fix:** Add JSON-LD: `Organization` (+ `sameAs` Instagram, logo, `contactPoint`), `LocalBusiness` (locality Jalandhar, region Punjab, postalCode 144001, country IN, openingHours 10:00–19:30 IST, telephone +91-98780-70123), `Product` + `Offer` (price 2600/3300, priceCurrency INR), `FAQPage` from `FAQS`, `BreadcrumbList` on inner pages. **Do not** add `AggregateRating` — `lib/reviews.ts` holds transcribed Instagram reviews and a `reviewNote` but **no numeric rating**, so fabricating one would violate Google's guidelines.

#### C5. Private/utility routes are indexable (no `noindex`, no `X-Robots-Tag`)
- **Evidence:** Live probes (no redirect): `/auth` **200**, `/profile` **200**, `/order/payment-gateway` **200**, `/dashboard/new` **200** (`<h1>Order your keepsake</h1>`), `/invoice/demo` **200**. None has a `<meta name="robots" content="noindex">` and none of the responses carries `X-Robots-Tag`. `/dashboard` and `/admin` → **307** to `/auth`.
- **Impact:** Transactional and account pages (`/auth` login, `/profile`, payment gateway, invoice, order-builder) can be crawled and indexed; thin/default-title pages compete with public content and expose utility UI in search results.
- **Fix:** Per-route `export const metadata = { robots: { index: false, follow: false } }` (or `layout.tsx` for client pages) on `/auth`, `/profile`, `/dashboard/*`, `/invoice/*`, `/order/payment-gateway`, `/admin/*`; add `X-Robots-Tag: noindex` for those path prefixes in `next.config.mjs` `headers()`; disallow them in `robots.ts`.

#### C6. 1.6 MB PNG is the preloaded LCP hero image, shown at 158×226
- **Evidence:** `raw/asset-sizes.json`: `dikor-dog-cutout.png` = **1,602.6 KB** (largest asset; next largest 424.9 KB). Homepage HTML: it is one of 2 `<link rel="preload" as="image">` tags (`/images/dikor-dog-cutout.png`) and carries `fetchPriority="high"`. DOM: rendered roughly 158×226 CSS px. Runtime trace: LCP element = this cutout, LCP 1243 ms on localhost with no throttling. 0 `<img>` use `srcset` (9 imgs total), 0 `<picture>`, **0 `next/image`** imports across `app/` + `components/`.
- **Impact:** Worst-case CWV risk on real mobile networks (a 1.6 MB uncompressed-resolution PNG as LCP); wasted bytes for every visitor; LCP delay on 3G/4G; no modern format (AVIF/WebP) or responsive sizes.
- **Fix:** Convert to AVIF/WebP (~120–200 KB at display size), serve responsive widths via `next/image` (`sizes`, `srcSet`) or a `<picture>` element; keep `fetchPriority="high"` only on the optimized asset.

#### C7. Two public routes server-render only a "Loading…" shell (no H1, no content)
- **Evidence:** `/how-to-order` → 200, 26,936 bytes, SSR body contains only Suspense fallback "Loading How to Order guide..." with **0 `<h1>`**, 0 `<h2>`, title = homepage default. `/auth` → 200, 27,067 bytes, fallback "Loading DIKOR sign-in...", 0 H1/H2. Source `app/how-to-order/page.tsx` line 185 does contain an `<h1>` but it sits inside `<Suspense>` and is never sent in SSR HTML.
- **Impact:** Crawlers see an empty shell for `/how-to-order` (a key commercial page) — no heading, no body, no links; the page can be indexed as thin/empty. (Client-side rendering still works for users, so this is a crawlability issue, not a UX outage.)
- **Fix:** Remove the client-only boundary for the guide content or render the `<h1>` + guide text in a server component outside Suspense; at minimum provide a static fallback with the H1 and first paragraph.

#### C8. No `metadataBase` / no `og:image` — social & entity previews have no image
- **Evidence:** `app/layout.tsx` metadata: `openGraph` has `title`, `description`, `type` only — **no `url`, `images`, `siteName`, `locale`**. No `twitter.images`. No `metadataBase`. Rendered HTML confirms: all 7 routes checked have `og:title`, `og:description`, `og:type`, `twitter:card`, `twitter:title`, `twitter:description` — **0 have `og:image`, `og:url`, `og:site_name`, `og:locale`, `twitter:image`**. `twitter.card` is `summary` (small card, auto-derived).
- **Impact:** Link shares on WhatsApp/Instagram/X/LinkedIn show no image or a wrong-size preview; `og:url` missing means platforms guess; entity/knowledge signals weak. This is listed Critical here because it's part of the same missing metadata foundation as canonicals and is a zero-risk one-file fix.
- **Fix:** In `app/layout.tsx`: `metadataBase: new URL("https://dikor.in")`, `openGraph: { url, siteName: "DIKOR", locale: "en_IN", images: [{ url: "/og/dikor-og.png", width: 1200, height: 630 }] }`, `twitter: { card: "summary_large_image", images: [...] }`. Create a 1200×630 OG image (reuse a studio photo).

### HIGH (14)

#### H1. Default homepage title/description inherited by multiple routes
- **Evidence (live SSR HTML):** `/` title 66 chars (from `title.default`), desc 238 chars. `/gallery` title 66 (default), desc 238; `/testimonials` 66 / 238; `/how-to-order` 66 / 238; `/auth` 66 / 238. `app/layout.tsx` sets `title.template: "%s · DIKOR"` but these routes export no metadata of their own (`gallery/page.tsx`, `testimonials/page.tsx`, `how-to-order/page.tsx`, `auth/page.tsx` — several are `"use client"` so they cannot export `metadata`).
- **Fix:** For client pages add a sibling `layout.tsx` (or `export const metadata` in a server `layout.tsx`) with unique title + description; e.g. `/gallery`: "Gallery of Handmade Pet Keepsakes & Sculpted Figurines · DIKOR".

#### H2. Meta description is 238 characters — truncated in SERPs
- **Evidence:** `app/layout.tsx` description = 238 chars; rendered on `/` and inherited by 4 routes. Google typically truncates ~155–160 chars.
- **Fix:** Rewrite to ≤155 chars, e.g. "Handmade sculpted pet keepsakes by DIKOR, Jalandhar. Turn your dog or cat's photo into a custom figurine. Pan-India delivery in 11–17 days." Give inner pages their own ≤155-char descriptions.

#### H3. 5 public pages have zero `<h1>`
- **Evidence:** Per-route HTML: `/contact` H1 = **0** (H2 = 2); `/terms-and-conditions` H1 = **0** (H2 = 7); `/privacy-policy` H1 = **0** (H2 = 7); `/cookie-policy` H1 = **0** (H2 = 6); `/return-refund-policy` H1 = **0** (H2 = 6). Root cause: `components/ui.tsx` `SectionHeading` renders `<h2>`.
- **Fix:** Make `SectionHeading` accept an `as` prop (`"h1" | "h2"`, default `"h2"`) and use `as="h1"` on the top heading of each of those pages; or add a visually-styled `<h1>` above the first section, keeping one H1 per page.

#### H4. Missing security headers on HTML responses
- **Evidence:** `raw/homepage-fetch.json` headers: `server: Vercel`, `strict-transport-security: max-age=63072000` present; **absent:** `content-security-policy`, `x-frame-options`, `x-content-type-options`, `referrer-policy`, `permissions-policy`, `x-robots-tag`. No `headers()` block exists in `next.config.mjs`. `access-control-allow-origin: *` is set on HTML.
- **Fix:** Add `async headers()` in `next.config.mjs` (global): `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and a baseline CSP (`frame-ancestors 'self'; base-uri 'self'; object-src 'none'` to start, expand with nonces/hashes after testing).

#### H5. No AI-discovery files (`llms.txt`, `ai-catalog.json`, MCP manifest)
- **Evidence:** `GET /llms.txt` → **404**; `GET /ai-catalog.json` → **404**; `GET /.well-known/ai-catalog.json` → **404**; `GET /.well-known/mcp-manifest.json` → **404** (`raw/geo-check.json`, `raw/sitemap.json`).
- **Fix:** Publish `/llms.txt` (markdown summary: brand, what's sold, prices, delivery window, contact, links to key pages) and optionally a machine-readable product catalog; ensure key content is server-rendered (see C7) so AI crawlers can read it.

#### H6. Image payload bloat — 13 assets >140 KB, 5.36 MB total
- **Evidence:** `raw/asset-sizes.json` (22 assets, 5.36 MB): `dikor-dog-cutout.png` 1602.6 KB, `decor.webp` 424.9, `ganesha.webp` 413.8, `dog-real.webp` 397.7, `pets-group.webp` 357.8, `artisan-painting.jpg` 355.4, `process-painting.webp` 342.0, `couple.webp` 299.5, `hero-dog.webp` 293.5, `cat-figurine.jpg` 249.6, `kid.webp` 224.5, `pet-portrait.jpg` 217.5, `cat-figurine-card.jpg` 142.7 — then `dikor-mark.png` 27.5. Runtime homepage transfer measured ~3,718 KB.
- **Fix:** Migrate `<img>` to `next/image` with `sizes`; re-encode at 2× display dimensions in AVIF/WebP; delete/replace unused 300–400 KB source images; cap any single hero asset at ≤250 KB.

#### H7. Oversized images rendered at small boxes (natural vs displayed mismatch)
- **Evidence:** Chrome DevTools runtime: `dikor-dog-cutout.png` natural 1011×1441, displayed 158×226; `hero-dog.webp` natural 1280×1920, displayed 541×406 and 341×341 (aspect ratio mismatch → distortion/CLS risk); `cat-figurine.jpg` 1440×2560 shown 341×341; `pets-group.webp` 1920×1280 shown 341×341; `decor.webp` 1920×1280 shown 541×406.
- **Fix:** Request correctly proportioned assets (square crops for square cards), set explicit `width`/`height`, use `object-fit: cover` in a fixed aspect-ratio container.

#### H8. `/how-to-order` and `/auth` titles/descriptions duplicate the homepage
- **Evidence:** see H1 — both render the homepage default title (66) and 238-char description.
- **Fix:** Unique title/desc via `layout.tsx`; `/auth` should also be `noindex` (C5).

#### H9. No dedicated category landing pages (dog / cat / gifting)
- **Evidence:** Crawl shows only `/order?product=prod_dogs`, `?product=prod_cats`, `?product=prod_gifting` (query params on one route, all returning identical `<title>` 19 chars / same template). No path-based category pages exist.
- **Fix:** Create indexable path URLs (`/keepsakes/dogs`, `/keepsakes/cats`, `/keepsakes/gifting`) with unique titles, H1, intro copy, Product/ItemList schema; canonicalise the current query variants to them.

#### H10. `/about` and `/faq` return 404
- **Evidence:** `GET /about` → **404**; `GET /faq` → **404**. FAQ content exists only as a `/#faq` anchor (6 Q&As in `lib/catalog.ts`) and studio story is embedded in homepage sections.
- **Fix:** Add `/about` (studio, founder/artisan story, Jalandhar location, process) and `/faq` (server-rendered Q&As + `FAQPage` schema), link both in the footer/header.

#### H11. `label-content-name-mismatch` (Lighthouse accessibility failure, both run 1 & run 3)
- **Evidence:** Lighthouse `label-content-name-mismatch` score 0. Mobile: 1 failing node — hero `<button aria-label="Scroll to sculpted categories">` with visible text "EXPLORE COLLECTIONS ↓". Desktop: 2 nodes — same hero button plus chat button visible text "STUDIO HELP" with `aria-label="Open DIKOR Studio Assistant"`.
- **Fix:** Make the accessible name contain the visible text, e.g. `aria-label="Explore collections — scroll to sculpted categories"` and `aria-label="Studio help — open DIKOR Studio Assistant"`, or drop the `aria-label` when visible text is sufficient.

#### H12. `color-contrast` failure — muted text on blush background (4.37:1)
- **Evidence:** Lighthouse `color-contrast` score 0 (both runs). Mobile: `section.bg-blush/45 > div.mx-auto > div.mb-10 > p.mt-3` — `#7a6e62` on `#f9efe8` = **4.37:1**, 14px normal text (needs 4.5:1). Source: `components/ui.tsx` `SectionHeading` sub-paragraph uses `text-charcoal-muted` on `bg-blush` sections. Computed alternatives: `charcoal-soft #4A4038` on `#F9EFE8` = **8.91:1**; `charcoal #2A2320` on `#F9EFE8` = 13.64:1.
- **Fix:** In `SectionHeading` (and the blush section in `app/page.tsx`), change `text-charcoal-muted` → `text-charcoal-soft` for body text on blush backgrounds.

#### H13. `color-contrast` failure — footer "DIKOR" wordmark (1.34:1)
- **Evidence:** Lighthouse: footer `p.select-none[aria-hidden]` large wordmark — `#3f3834` on `#2a2320` = **1.34:1** (needs 3:1 for large text). Source: footer wordmark uses `text-cream/10`. Computed: `cream/20` = 1.86:1, `cream/30` = 2.57:1, `cream/35` = 2.99:1, **`cream/40` = 3.5:1**, `cream/45` = 4.07:1.
- **Fix:** Use `text-cream/40` (or `/45`) on the footer wordmark, or mark it purely decorative with `role="presentation"` and remove it from the accessibility tree only if it truly is not text.

#### H14. No `tel:` link and two different support emails
- **Evidence:** Homepage DOM: 37 `<a>`; external links only `wa.me/919878070123` and `instagram.com/dikor_in/`; **zero `tel:` links**; two `mailto:` links — `orders@dikor.in` and `dikorgifts@gmail.com`. Support phone `+91 98780 70123` appears only via WhatsApp deep link.
- **Fix:** Add a `tel:+919878070123` link in header/footer/contact (tap-to-call); standardise on one primary email (`orders@dikor.in`) for schema `contactPoint` and NAP consistency, listing the second only as an alias if genuinely used.

### MEDIUM (10)

#### M1. Two-hop redirect on `http://www.dikor.in/`
- **Evidence:** `http://www.dikor.in/` → **308** → `https://www.dikor.in/` → **308** → `https://dikor.in/`. Whereas `http://dikor.in/` → 308 → `https://dikor.in/` (single hop), `https://www.dikor.in/` → 308 → `https://dikor.in/` (single hop).
- **Fix:** In Vercel/domain config, redirect `http://www` directly to `https://dikor.in` (or at least ensure one hop to apex).

#### M2. HTML served with `cache-control: public, max-age=0, must-revalidate`
- **Evidence:** Homepage response header `cache-control: public, max-age=0, must-revalidate`, `x-vercel-cache: HIT`, `age: 82217`. Vercel edge cache serves it, but browsers revalidate every navigation.
- **Fix:** Review whether `max-age=0` is intentional (it's the Next.js default); for static marketing pages consider `s-maxage=31536000, stale-while-revalidate` at the CDN while keeping HTML fresh via ISR.

#### M3. `access-control-allow-origin: *` on HTML responses
- **Evidence:** Homepage `access-control-allow-origin: *`.
- **Fix:** Scope CORS to the API routes that need it; remove from HTML/document responses unless there's a concrete cross-origin consumer.

#### M4. Five homepage RSC prefetches of other routes on first load
- **Evidence:** Runtime network capture: 45 requests, all 200; includes prefetch RSC payloads + chunks for `/order`, `/how-to-order`, `/gallery`, `/testimonials`, `/auth` triggered by `<Link prefetch>` on first view.
- **Fix:** Confirm these are intentional; consider `prefetch={false}` for below-the-fold footer/legal links and low-priority destinations to reduce first-load bytes on mobile.

#### M5. Thin policy pages indexable with no unique value
- **Evidence:** Policy pages 36–42 KB HTML, H2 count 6–7, 0 H1, default-ish descriptions 145–175 chars; all indexable (no `noindex`), no canonical.
- **Fix:** Either enrich (effective date, contact route, jurisdiction) and give unique titles/H1s, or set `noindex, follow` on legal boilerplate pages you don't want in the index.

#### M6. `manifest.ts` present but no theme/icon linkage issues checked — verify PWA metadata
- **Evidence:** `app/manifest.ts` exists; homepage `<head>` includes manifest/icons links. Not a failure — recorded so it isn't lost.
- **Fix:** Confirm `name`, `short_name`, `start_url: "/"`, icons 192/512 exist and return 200.

#### M7. Homepage `<h2>` count 5 but category sections lack keyword-bearing headings
- **Evidence:** `/` H1 = 1, H2 = 5. Category blocks ("sculpted categories") rely on visual cards; heading text doesn't consistently mention "custom pet figurine / pet keepsake / dog / cat".
- **Fix:** Ensure section headings contain the commercial terms: e.g. "Custom Dog Keepsakes", "Custom Cat Keepsakes", "Pet Gifts".

#### M8. FAQ content not exposed on a crawlable page or in schema
- **Evidence:** 6 Q&As in `lib/catalog.ts` (`FAQS`), rendered only inside homepage accordion/`#faq`; `/faq` 404; no `FAQPage` JSON-LD.
- **Fix:** Add `/faq` page + `FAQPage` JSON-LD (with matching visible text).

#### M9. Delivery/price/shipping text not consistently on-page (trust signals)
- **Evidence:** Source constants: `DISPATCH_DAYS 8`, `DELIVERY_WINDOW_TEXT "11-17 days"`, `ADVANCE_PCT 75` / `BALANCE_PCT 25`, 4 `INCLUDED_ALWAYS` items. These exist but `/how-to-order` (where they'd be explained) is client-only (C7).
- **Fix:** Surface delivery window, advance/balance terms, and "included always" list in server-rendered text on `/how-it-works` and `/faq`; add to Offer `shippingDetails`/`priceSpecification` when Product schema lands.

#### M10. Accessibility 96 (not 100) on both form factors due to the contrast + label mismatches
- **Evidence:** Lighthouse accessibility score **0.96** mobile and desktop; failing audits `color-contrast` and `label-content-name-mismatch` only.
- **Fix:** Covered by H11–H13; after those, re-run Lighthouse expecting a11y 100.

### LOW (7)

#### L1. No `BreadcrumbList` / breadcrumb navigation on inner pages
- **Evidence:** No JSON-LD anywhere; inner pages (order, policies) have no breadcrumb trail in HTML.
- **Fix:** Add breadcrumbs UI + `BreadcrumbList` JSON-LD on `/order`, `/how-it-works`, `/how-to-order`, policies.

#### L2. `x-robots-tag` absent even where useful (e.g. API routes)
- **Evidence:** No `x-robots-tag` on homepage or probed routes; `/api/*` not covered.
- **Fix:** Add `X-Robots-Tag: noindex` for `/api/*` and private paths in `next.config.mjs`.

#### L3. `robots.txt` absent means no `Host`/sitemap hint for Bing
- **Evidence:** as C1/C2; Bing prefers `BingSiteAuth.xml` too (not checked/present in `public/`).
- **Fix:** After adding `robots.ts`, add `BingSiteAuth.xml` if you use Bing Webmaster Tools.

#### L4. Twitter card type `summary` (small) instead of `summary_large_image`
- **Evidence:** Rendered HTML `twitter:card` = `summary`; no `twitter:image`.
- **Fix:** Switch to `summary_large_image` once the OG image exists (C8).

#### L5. `og:type` is `website` on product/order pages too
- **Evidence:** All routes checked emit `og:type` `website`; `/order` (product listing) still `website`.
- **Fix:** Use `og:type: "product"` on product detail (if/when added) and keep `website` elsewhere.

#### L6. `lang="en"` only — consider `en-IN` for India targeting
- **Evidence:** `<html lang="en">`.
- **Fix:** `lang="en-IN"` (optional; small geo-relevance gain).

#### L7. No `og:locale:alternate` / `og:site_name` (part of C8 but separately verifiable)
- **Evidence:** 0/7 routes have `og:site_name` or `og:locale`.
- **Fix:** Included in C8 metadata fix.

---

## Recommended Approaches

Three concrete paths, with tradeoffs. All are engineering-only and reversible.

### Option A — Foundations first (metadata, robots, sitemap, noindex) — **RECOMMENDED**
- **Scope:** `app/robots.ts`, `app/sitemap.ts`, `metadataBase` + per-route `alternates.canonical`, per-route `layout.tsx` metadata for client pages (gallery, testimonials, how-to-order, auth), `noindex` + `X-Robots-Tag` for private routes, OG image + `twitter:card`.
- **Why first:** Resolves 4 of 8 Criticals and ~6 Highs; touches no visual design; low regression risk; unblocks Search Console submission correctly.
- **Effort:** ~0.5–1 day. **Risk:** Low.

### Option B — Entity & rich-result layer (structured data)
- **Scope:** JSON-LD components injected from server components: `Organization`, `LocalBusiness` (Jalandhar, Punjab 144001, IN; hours 10:00–19:30 IST; phone +91-98780-70123; Instagram `@dikor_in`), `Product` + `Offer` (₹2,600 / ₹3,300 INR), `FAQPage` from `FAQS`, `BreadcrumbList`. No `AggregateRating` until a real rating field exists.
- **Why second:** Depends on canonical URLs + sitemap from A to point to; makes the brand eligible for rich results and AI answer extraction.
- **Effort:** ~1 day. **Risk:** Low–medium (validate with Rich Results Test; FAQ rich results are limited to authoritative gov/health sites now, so treat FAQPage as semantic clarity, not a guaranteed snippet).

### Option C — Media, CWV & accessibility sweep
- **Scope:** Optimize `dikor-dog-cutout.png` (1.6 MB → AVIF/WebP ~150 KB, responsive `next/image`), bulk image re-encoding, fix displayed-vs-natural aspect mismatches, `SectionHeading` `as="h1"`, contrast token swaps (`text-charcoal-soft` on blush, `text-cream/40` footer wordmark), `aria-label` alignment, server-render `/how-to-order` content outside Suspense.
- **Why third:** Bigger user-facing payoff but the largest diff and the most re-testing; doing it after A/B lets you measure schema/indexation impact separately.
- **Effort:** ~1–2 days. **Risk:** Medium (visual regressions; re-run Lighthouse + screenshot review after).

**Recommended order: A → B → C.** After A+B, re-run this audit's checks; expect Technical SEO, Sitemaps, Schema, Content, and AI Search categories to move materially. Re-check CrUX field data ~28 days after deploy, since field CWV was not measurable at audit time.

---

## Evidence Index

| File | What it holds |
|---|---|
| `raw/homepage.html` | Homepage SSR HTML (51,620 B) — title/desc, DOM, preloads, links |
| `raw/homepage-fetch.json` | Response headers + security_headers block, redirect probes |
| `raw/contact.html` | Contact page SSR HTML |
| `raw/sitemap.json` | Probes for robots.txt / sitemap / llms.txt / ai-catalog |
| `raw/schema-home.json` | JSON-LD count on homepage (0) |
| `raw/geo-check.json` | AI-discovery / GEO checks |
| `raw/crawl-summary.json`, `raw/crawl-stdout.json` | 19-URL crawl, 0 errors, duplicate/query URLs |
| `raw/asset-sizes.json` | 22 image assets, 5.36 MB, per-file bytes |
| `raw/lighthouse/lh-run1.json/.html` | Lighthouse mobile (a11y 0.96, BP 100, SEO 100, agentic 100) |
| `raw/lighthouse/lh-run3.json/.html` | Lighthouse desktop (a11y 0.96, BP 100, SEO 100, agentic 100, CLS 0.001) |

**VERDICT: FAIL — no robots.txt (404), no sitemap.xml (404), zero canonical tags and zero JSON-LD across all crawled pages, private routes indexable, and a 1.6 MB LCP image.**
