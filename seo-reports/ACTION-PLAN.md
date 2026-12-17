# DIKOR SEO Action Plan

**Source audit:** [2026-12-16-dikor-seo-audit.md](./2026-12-16-dikor-seo-audit.md) — score 69/100, 8 Critical / 14 High / 10 Medium / 7 Low
**Generated:** 2026-12-16
**Ordering:** impact × effort (highest ROI first). Nothing here has been applied — the audit was read-only.

Legend: `- [ ]` = not started. Snippets are paste-ready for Next.js 14.2.18 App Router on Vercel.

---

## Critical

- [ ] **No `robots.txt` (404)** — `https://dikor.in/robots.txt`
  - **Fix:** create `app/robots.ts`:
    ```ts
    import type { MetadataRoute } from "next";

    export default function robots(): MetadataRoute.Robots {
      return {
        rules: [
          {
            userAgent: "*",
            allow: "/",
            disallow: [
              "/admin",
              "/admin/",
              "/dashboard",
              "/dashboard/",
              "/profile",
              "/invoice",
              "/invoice/",
              "/order/payment-gateway",
              "/auth",
              "/auth/callback",
              "/api/",
            ],
          },
        ],
        sitemap: "https://dikor.in/sitemap.xml",
        host: "https://dikor.in",
      };
    }
    ```
  - **Verify:** `curl -sI https://dikor.in/robots.txt` → `HTTP/2 200`, `content-type: text/plain`.

- [ ] **No `sitemap.xml` (404)** — `https://dikor.in/sitemap.xml`, `/sitemap_index.xml`
  - **Fix:** create `app/sitemap.ts` (public routes only — no query variants, no private routes):
    ```ts
    import type { MetadataRoute } from "next";

    const BASE = "https://dikor.in";

    export default function sitemap(): MetadataRoute.Sitemap {
      const now = new Date();
      const pages: Array<[string, number, MetadataRoute.Sitemap[number]["changeFrequency"]]> = [
        ["/", 1, "weekly"],
        ["/order", 0.9, "weekly"],
        ["/how-to-order", 0.8, "monthly"],
        ["/how-it-works", 0.8, "monthly"],
        ["/gallery", 0.7, "weekly"],
        ["/testimonials", 0.7, "monthly"],
        ["/contact", 0.6, "yearly"],
        ["/terms-and-conditions", 0.3, "yearly"],
        ["/privacy-policy", 0.3, "yearly"],
        ["/cookie-policy", 0.3, "yearly"],
        ["/return-refund-policy", 0.3, "yearly"],
      ];
      return pages.map(([path, priority, changeFrequency]) => ({
        url: `${BASE}${path}`,
        lastModified: now,
        changeFrequency,
        priority,
      }));
    }
    ```
  - **Verify:** `curl -s https://dikor.in/sitemap.xml | Select-String "<loc>"` → 11 `<loc>` entries; submit in Search Console → Sitemaps.

- [ ] **Zero canonical tags on all 12 audited routes** — every page (`/`, `/gallery`, `/testimonials`, `/how-it-works`, `/order`, `/contact`, 4 policy pages, `/how-to-order`, `/auth`)
  - **Fix:** in `app/layout.tsx` metadata add:
    ```ts
    metadataBase: new URL("https://dikor.in"),
    ```
    then per route, in each `page.tsx`/`layout.tsx` metadata:
    ```ts
    alternates: { canonical: "/gallery" }, // "/" for homepage, "/order", etc.
    ```
    For client-component pages, put `export const metadata` in a sibling `layout.tsx` (see High section).
  - **Verify:** `curl -s https://dikor.in/gallery | Select-String 'rel="canonical"'` → `<link rel="canonical" href="https://dikor.in/gallery"/>`.

- [ ] **Zero structured data (0 JSON-LD) site-wide** — all routes
  - **Fix:** add a `components/json-ld.tsx` server component:
    ```tsx
    export function JsonLd({ data }: { data: Record<string, unknown> }) {
      return (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      );
    }
    ```
    Organization + LocalBusiness (root layout):
    ```ts
    {
      "@context": "https://schema.org",
      "@type": ["Organization", "LocalBusiness"],
      "@id": "https://dikor.in/#organization",
      name: "DIKOR",
      legalName: "DIKOR · A Brand of Qanimo",
      url: "https://dikor.in/",
      logo: "https://dikor.in/brand/dikor-mark.png",
      image: "https://dikor.in/og/dikor-og.png",
      description: "Handmade sculpted pet keepsakes — custom dog and cat figurines made from your photos.",
      telephone: "+91-98780-70123",
      email: "orders@dikor.in",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Jalandhar",
        addressRegion: "Punjab",
        postalCode: "144001",
        addressCountry: "IN"
      },
      openingHoursSpecification: [{
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"],
        opens: "10:00",
        closes: "19:30"
      }],
      sameAs: ["https://www.instagram.com/dikor_in/"],
      contactPoint: [{
        "@type": "ContactPoint",
        telephone: "+91-98780-70123",
        contactType: "customer support",
        areaServed: "IN",
        availableLanguage: ["en", "hi"]
      }]
    }
    ```
    Product + Offer on `/order` (repeat per product, or use `ItemList`):
    ```ts
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Custom Sculpted Pet Keepsake — 5 inch",
      image: ["https://dikor.in/images/dikor-dog-cutout.png"],
      description: "Hand-sculpted figurine of your dog or cat, made from your photos.",
      brand: { "@type": "Brand", name: "DIKOR" },
      offers: {
        "@type": "Offer",
        price: "2600",
        priceCurrency: "INR",
        availability: "https://schema.org/InStock",
        url: "https://dikor.in/order"
      }
    }
    ```
    (6-inch variant: `price: "3300"`.) FAQPage from `FAQS` in `lib/catalog.ts`:
    ```ts
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a }
      }))
    }
    ```
    ⚠️ **Do not** add `AggregateRating` — `lib/reviews.ts` has transcribed reviews but no numeric rating; inventing one breaks Google's structured-data policy.
  - **Verify:** [Rich Results Test](https://search.google.com/test/rich-results) on `https://dikor.in/` and `/order`; `curl -s https://dikor.in/ | Select-String "application/ld+json"`.

- [ ] **Private routes indexable (200, no `noindex`, no `X-Robots-Tag`)** — `/auth`, `/profile`, `/order/payment-gateway`, `/dashboard/new`, `/invoice/demo`
  - **Fix (per route, or in a route-group `layout.tsx`):**
    ```ts
    export const metadata = { robots: { index: false, follow: false } };
    ```
    Plus a belt-and-braces header in `next.config.mjs`:
    ```js
    async headers() {
      const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
      return [
        { source: "/auth/:path*", headers: noindex },
        { source: "/profile/:path*", headers: noindex },
        { source: "/dashboard/:path*", headers: noindex },
        { source: "/invoice/:path*", headers: noindex },
        { source: "/order/payment-gateway", headers: noindex },
        { source: "/admin/:path*", headers: noindex },
        { source: "/api/:path*", headers: noindex },
      ];
    }
    ```
  - **Verify:** `curl -sI https://dikor.in/auth | Select-String -Pattern "x-robots-tag|HTTP/"` → `200` + `noindex, nofollow`; `curl -s https://dikor.in/auth | Select-String 'name="robots"'`.

- [ ] **1.6 MB preloaded LCP PNG rendered at 158×226** — `/` (`/images/dikor-dog-cutout.png`, 1,602.6 KB)
  - **Fix:** export an AVIF/WebP at 2× display size (≈320×460 → ~150 KB) and serve responsively. Fastest path without a refactor:
    ```tsx
    <picture>
      <source srcSet="/images/dikor-dog-cutout.avif 1x, /images/dikor-dog-cutout@2x.avif 2x" type="image/avif" />
      <source srcSet="/images/dikor-dog-cutout.webp 1x, /images/dikor-dog-cutout@2x.webp 2x" type="image/webp" />
      <img
        src="/images/dikor-dog-cutout.png"
        alt="Sculpted dog keepsake by DIKOR"
        width={320}
        height={460}
        fetchPriority="high"
        decoding="async"
      />
    </picture>
    ```
    Better long-term: `next/image` with `priority` + `sizes="(max-width: 768px) 40vw, 20vw"`.
  - **Verify:** `raw/asset-sizes.json` equivalent — new file ≤250 KB; DevTools Network shows `image/avif`; LCP element unchanged but byte weight drops.

- [ ] **No `metadataBase`, no `og:image`, no `og:url`, no `og:site_name`** — all routes
  - **Fix:** in `app/layout.tsx`:
    ```ts
    metadataBase: new URL("https://dikor.in"),
    openGraph: {
      type: "website",
      url: "https://dikor.in/",
      siteName: "DIKOR",
      locale: "en_IN",
      title: "DIKOR — Handmade Sculpted Pet Keepsakes",
      description: "Turn your dog or cat's photo into a handmade sculpted keepsake. Made in Jalandhar, delivered across India in 11–17 days.",
      images: [{ url: "/og/dikor-og.png", width: 1200, height: 630, alt: "DIKOR handmade pet keepsakes" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "DIKOR — Handmade Sculpted Pet Keepsakes",
      description: "Custom dog & cat figurines from your photos. Pan-India delivery.",
      images: ["/og/dikor-og.png"],
    },
    ```
    Then create `public/og/dikor-og.png` at exactly 1200×630.
  - **Verify:** `curl -s https://dikor.in/ | Select-String 'og:image|og:url|og:site_name|twitter:card'`; paste URL into WhatsApp/X composer preview.

---

## High

- [ ] **Homepage title/description inherited by 4 routes** — `/gallery`, `/testimonials`, `/how-to-order`, `/auth` (title 66 chars, desc 238 chars each)
  - **Fix:** these are client pages, so add a server `layout.tsx` beside each:
    ```ts
    // app/gallery/layout.tsx
    import type { Metadata } from "next";
    export const metadata: Metadata = {
      title: "Gallery — Handmade Pet Keepsakes",
      description: "See finished DIKOR dog and cat keepsakes: sculpted figurines painted from real pet photos.",
      alternates: { canonical: "/gallery" },
    };
    export default function GalleryLayout({ children }: { children: React.ReactNode }) {
      return children;
    }
    ```
    Repeat for `/testimonials` ("Testimonials — What Pet Parents Say"), `/how-to-order` ("How to Order — 4 Photos, 8 Days"), `/auth` (title "Sign In" + `robots: { index: false }`).
  - **Verify:** `curl -s https://dikor.in/gallery | Select-String "<title>|name=\"description\""` → unique values.

- [ ] **Meta description 238 chars (truncated)** — `/` + 4 inherited routes
  - **Fix:** in `app/layout.tsx` replace with ≤155 chars:
    ```ts
    description: "Handmade sculpted pet keepsakes from your photos. Custom dog & cat figurines by DIKOR, Jalandhar. Delivered across India in 11–17 days.",
    ```
    (154 chars.) Give each inner page its own ≤155-char description.
  - **Verify:** `curl -s https://dikor.in/ | Select-String 'name="description"'` and count characters ≤160.

- [ ] **5 pages with zero `<h1>`** — `/contact`, `/terms-and-conditions`, `/privacy-policy`, `/cookie-policy`, `/return-refund-policy`
  - **Fix:** `components/ui.tsx` — make `SectionHeading` polymorphic:
    ```tsx
    export function SectionHeading({
      as: Tag = "h2",
      ...
    }: { as?: "h1" | "h2" | "h3"; /* existing props */ }) {
      return (
        <Tag className="...">
          {title}
          <p className="mt-3 text-charcoal-soft">{subtitle}</p>
        </Tag>
      );
    }
    ```
    Then pass `as="h1"` on the first heading of each of those 5 pages. (Note: `text-charcoal-muted` → `text-charcoal-soft` also fixes the contrast failure — see below.)
  - **Verify:** `curl -s https://dikor.in/contact | Select-String "<h1"` → 1 match; repeat for the 4 policy URLs.

- [ ] **Missing security headers** — all HTML responses
  - **Fix:** `next.config.mjs`:
    ```js
    async headers() {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            { key: "X-Frame-Options", value: "SAMEORIGIN" },
            { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
            { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
            {
              key: "Content-Security-Policy",
              value: [
                "default-src 'self'",
                "img-src 'self' data: https:",
                "script-src 'self' 'unsafe-inline'",
                "style-src 'self' 'unsafe-inline'",
                "frame-ancestors 'self'",
                "base-uri 'self'",
                "object-src 'none'",
              ].join("; "),
            },
          ],
        },
      ];
    },
    ```
    Start with the CSP above, verify no console violations, then tighten `script-src` with nonces.
  - **Verify:** `curl -sI https://dikor.in/` shows all five headers; open DevTools console on `/`, `/order`, `/gallery` → 0 CSP violations.

- [ ] **No AI-discovery files** — `/llms.txt`, `/ai-catalog.json`, `/.well-known/ai-catalog.json`, `/.well-known/mcp-manifest.json` all 404
  - **Fix:** create `public/llms.txt`:
    ```markdown
    # DIKOR

    > Handmade sculpted pet keepsakes. Custom dog and cat figurines made from your photos in Jalandhar, India.

    ## Products
    - Custom Sculpted Pet Keepsake, 5 inch — INR 2,600
    - Custom Sculpted Pet Keepsake, 6 inch — INR 3,300

    ## Details
    - Dispatch: 8 days. Delivery: 11–17 days across India.
    - Payment: 75% advance, 25% balance.
    - Contact: orders@dikor.in · WhatsApp +91 98780 70123 · Instagram @dikor_in

    ## Pages
    - [Order](https://dikor.in/order)
    - [How it works](https://dikor.in/how-it-works)
    - [How to order](https://dikor.in/how-to-order)
    - [Gallery](https://dikor.in/gallery)
    - [Testimonials](https://dikor.in/testimonials)
    - [Contact](https://dikor.in/contact)
    ```
  - **Verify:** `curl -sI https://dikor.in/llms.txt` → 200 `text/plain`.

- [ ] **Image payload 5.36 MB across 22 assets; 13 files >140 KB** — homepage + inner pages
  - **Fix:** script the re-encode (`sharp` is already available via Next):
    ```js
    // scripts/optimize-images.mjs  (run once, commit outputs)
    import sharp from "sharp";
    import { readdir, stat } from "node:fs/promises";
    const dir = "public/images";
    for (const f of await readdir(dir)) {
      if (!/\.(png|jpe?g|webp)$/i.test(f)) continue;
      const src = `${dir}/${f}`;
      const base = f.replace(/\.(png|jpe?g|webp)$/i, "");
      await sharp(src).resize({ width: 1600, withoutEnlargement: true })
        .avif({ quality: 55 }).toFile(`${dir}/${base}.avif`);
      await sharp(src).resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 72 }).toFile(`${dir}/${base}.webp`);
    }
    ```
  - **Verify:** `Get-ChildItem public\images | Measure-Object Length -Sum` before/after; target <1.5 MB total; each hero <250 KB.

- [ ] **Images displayed far smaller than natural size, wrong aspect** — `/` (`hero-dog.webp` 1280×1920 shown 541×406 & 341×341; `cat-figurine.jpg` 1440×2560 shown 341×341; `pets-group.webp` 1920×1280 shown 341×341)
  - **Fix:** crop sources to the aspect ratio actually rendered (square for square cards), set `width`/`height` on every `<img>`, wrap in `aspect-square`/`aspect-[4/3]` containers with `object-cover`.
  - **Verify:** DevTools → Elements → each img has `naturalWidth` within ~2× of `clientWidth`; no layout shift on reload (Performance panel CLS ≈ 0).

- [ ] **`/how-to-order` server-renders only "Loading How to Order guide..." (no H1/content)** — `https://dikor.in/how-to-order`
  - **Fix:** in `app/how-to-order/page.tsx`, move the `<h1>` and the guide body outside `<Suspense>`; keep only genuinely async parts (user-specific state) inside. If the whole page needs `useSearchParams`, wrap just that hook usage in a small client child component and keep the static guide in the server component.
  - **Verify:** `curl -s https://dikor.in/how-to-order | Select-String "<h1|Loading How to Order"` → `<h1>` present, "Loading" string absent from SSR HTML.

- [ ] **`/auth` server-renders only "Loading DIKOR sign-in..."** — `https://dikor.in/auth`
  - **Fix:** same pattern as above, plus `robots: { index: false }`. The visible sign-in UI can stay client-side; just ensure a real title/H1 exists server-side.
  - **Verify:** `curl -s https://dikor.in/auth | Select-String "<h1|name=\"robots\""`.

- [ ] **`label-content-name-mismatch`** — `/` hero scroll button (`aria-label="Scroll to sculpted categories"` vs visible "EXPLORE COLLECTIONS ↓"); chat button (`aria-label="Open DIKOR Studio Assistant"` vs visible "STUDIO HELP")
  - **Fix:**
    ```tsx
    <button aria-label="Explore collections — scroll to sculpted categories">
      EXPLORE COLLECTIONS ↓
    </button>
    <button aria-label="Studio help — open DIKOR Studio Assistant">
      STUDIO HELP
    </button>
    ```
  - **Verify:** Lighthouse accessibility → `label-content-name-mismatch` score 1; axe DevTools 0 violations.

- [ ] **`color-contrast` — muted text on blush (4.37:1)** — `section.bg-blush/45` sub-paragraph, `components/ui.tsx` `SectionHeading`
  - **Fix:** `text-charcoal-muted` → `text-charcoal-soft` (`#4A4038` on `#F9EFE8` = **8.91:1**).
  - **Verify:** Lighthouse `color-contrast` → score 1; DevTools picker shows ≥4.5:1.

- [ ] **`color-contrast` — footer "DIKOR" wordmark (1.34:1)** — footer `p.select-none[aria-hidden]`
  - **Fix:** `text-cream/10` → `text-cream/40` (**3.5:1**, clears the 3:1 large-text bar); `/45` = 4.07:1 if you want margin.
  - **Verify:** Lighthouse `color-contrast` → score 1.

- [ ] **No `tel:` link; two different support emails** — `/`, `/contact`
  - **Fix:** add `<a href="tel:+919878070123">+91 98780 70123</a>` to header, footer, and `/contact`. Standardise schema `email` on `orders@dikor.in`; keep `dikorgifts@gmail.com` only if it's a real inbox, and show it as a labelled alias ("Gifting enquiries").
  - **Verify:** `curl -s https://dikor.in/contact | Select-String "tel:\+91"`; Rich Results Test shows one consistent email in Organization.

- [ ] **No path-based category pages; `/order?product=...` ×3 are the only entry points** — `https://dikor.in/order?product=prod_dogs|prod_cats|prod_gifting`
  - **Fix:** add `/keepsakes/dogs`, `/keepsakes/cats`, `/keepsakes/gifting` as real pages (title, H1, 150–300 words intro, gallery, `ItemList`/`Product` schema), then set `alternates.canonical` on `/order?product=*` to the matching new path (or to `/order` until they exist).
  - **Verify:** `curl -sI https://dikor.in/keepsakes/dogs` → 200; each has unique `<title>` and one `<h1>`.

- [ ] **`/about` and `/faq` return 404** — `https://dikor.in/about`, `https://dikor.in/faq`
  - **Fix:** create both. `/about`: studio story, who sculpts, Jalandhar workshop, process photos, "A Brand of Qanimo". `/faq`: render the 6 `FAQS` from `lib/catalog.ts` server-side + `FAQPage` JSON-LD. Link both in footer + `sitemap.ts`.
  - **Verify:** `curl -sI https://dikor.in/about` → 200; `/faq` HTML contains all 6 question strings.

---

## Medium

- [ ] **Two-hop redirect on `http://www.dikor.in/`** — `http://www.dikor.in/` → 308 → `https://www.dikor.in/` → 308 → `https://dikor.in/`
  - **Fix:** in Vercel → Project → Domains, set `www.dikor.in` to redirect to `dikor.in` and let the platform issue a single 308 from `http://www` straight to `https://dikor.in`.
  - **Verify:** `curl -sI --max-redirs 0 http://www.dikor.in/ | Select-String "location|HTTP/"` → one hop to `https://dikor.in/`.

- [ ] **HTML `cache-control: public, max-age=0, must-revalidate`** — all pages
  - **Fix:** for static marketing routes add an ISR/`s-maxage` policy in `next.config.mjs` headers (or per-route `export const revalidate`), e.g. `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` on `/`, `/how-it-works`, `/gallery`, `/testimonials`.
  - **Verify:** `curl -sI https://dikor.in/` shows the new `cache-control`; `x-vercel-cache: HIT` after warm-up.

- [ ] **`access-control-allow-origin: *` on HTML** — `/`
  - **Fix:** remove the wildcard from document responses; scope CORS per-route in the relevant `/api/*` handlers only.
  - **Verify:** `curl -sI https://dikor.in/ | Select-String "access-control"` → no match on HTML; API routes still return their intended CORS header.

- [ ] **5 homepage RSC prefetches on first load** — `/` prefetching `/order`, `/how-to-order`, `/gallery`, `/testimonials`, `/auth`
  - **Fix:** set `prefetch={false}` on footer/legal/low-priority `<Link>`s; keep prefetch on primary nav.
  - **Verify:** DevTools Network on fresh load → RSC prefetch request count drops; measure transfer size before/after.

- [ ] **Thin policy pages indexable** — `/terms-and-conditions`, `/privacy-policy`, `/cookie-policy`, `/return-refund-policy`
  - **Fix:** add effective date, contact route, jurisdiction line, and an H1 (see High). If you'd rather not compete with them: `robots: { index: false, follow: true }`.
  - **Verify:** `curl -s https://dikor.in/privacy-policy | Select-String "<h1|name=\"robots\""`.

- [ ] **Manifest metadata unverified** — `/manifest.webmanifest` (via `app/manifest.ts`)
  - **Fix:** confirm `name`, `short_name`, `start_url: "/"`, `display: "standalone"`, icons 192×192 + 512×512 all resolve.
  - **Verify:** `curl -s https://dikor.in/manifest.webmanifest`; DevTools → Application → Manifest → no warnings.

- [ ] **Section headings don't carry commercial keywords** — `/` (H2 count 5, category blocks)
  - **Fix:** rename visible headings to "Custom Dog Keepsakes", "Custom Cat Keepsakes", "Pet Gifts & Memorials".
  - **Verify:** `curl -s https://dikor.in/ | Select-String "<h2"`.

- [ ] **FAQ not on a crawlable page and not in schema** — `/#faq`
  - **Fix:** covered by the `/faq` page + `FAQPage` JSON-LD above; keep the homepage accordion but link it to `/faq`.
  - **Verify:** Rich Results Test on `/faq` → FAQPage detected, 6 questions.

- [ ] **Delivery/payment terms only in source constants, not server-rendered text** — `/how-it-works`, `/order`
  - **Fix:** render `DISPATCH_DAYS` (8), `DELIVERY_WINDOW_TEXT` ("11–17 days"), 75/25 advance/balance, and the 4 `INCLUDED_ALWAYS` items as visible text on `/how-it-works`; add `shippingDetails` to `Offer`.
  - **Verify:** `curl -s https://dikor.in/how-it-works | Select-String "11-17|11–17|75%"`.

- [ ] **Accessibility 0.96 (not 100)** — `/`
  - **Fix:** covered by the contrast + label items; no separate work.
  - **Verify:** re-run Lighthouse mobile → accessibility 1.0.

---

## Low

- [ ] **No breadcrumbs / `BreadcrumbList`** — `/order`, `/how-it-works`, `/how-to-order`, policies
  - **Fix:** add a breadcrumb UI component and emit `BreadcrumbList` JSON-LD.
  - **Verify:** Rich Results Test → Breadcrumbs detected.

- [ ] **No `X-Robots-Tag` on API routes** — `/api/*`
  - **Fix:** included in the `next.config.mjs` headers block above.
  - **Verify:** `curl -sI https://dikor.in/api/<any>` → `x-robots-tag: noindex, nofollow`.

- [ ] **No `BingSiteAuth.xml`** — site root
  - **Fix:** only if you use Bing Webmaster Tools — verify the site there and drop the generated file in `public/`.
  - **Verify:** `curl -sI https://dikor.in/BingSiteAuth.xml` → 200.

- [ ] **`twitter:card` is `summary` (small)** — all routes
  - **Fix:** switch to `summary_large_image` together with the OG image work.
  - **Verify:** `curl -s https://dikor.in/ | Select-String "twitter:card"`.

- [ ] **`og:type` is `website` on product/order pages** — `/order`
  - **Fix:** use `og:type: "product"` if/when product detail pages exist; otherwise leave `website`.
  - **Verify:** `curl -s https://dikor.in/order | Select-String "og:type"`.

- [ ] **`<html lang="en">` only** — all routes
  - **Fix:** `lang="en-IN"` in `app/layout.tsx` for India geo-relevance.
  - **Verify:** `curl -s https://dikor.in/ | Select-String '<html lang'`.

- [ ] **`og:locale` / `og:site_name` missing** — all routes
  - **Fix:** included in the C8 metadata block.
  - **Verify:** `curl -s https://dikor.in/ | Select-String "og:locale|og:site_name"`.

---

## Sequence & Effort

| Phase | Items | Effort | Expected effect |
|---|---|---|---|
| 1 — Foundations | robots.ts, sitemap.ts, metadataBase + canonicals, noindex private routes, OG image | ~1 day | Clears 5 Criticals; makes GSC submission meaningful |
| 2 — Entity layer | Organization/LocalBusiness, Product/Offer, FAQPage, BreadcrumbList | ~1 day | Rich-result eligibility; AI-citation surface |
| 3 — Media & a11y | next/image + AVIF/WebP, aspect fixes, H1 fix, contrast, aria-labels, server-render `/how-to-order` | ~1.5 days | CWV byte weight, a11y 100, thin-page fix |
| 4 — Content depth | `/about`, `/faq`, `/keepsakes/*`, tel link, email standardisation | ~1–2 days | E-E-A-T, long-tail queries |

**Re-verify after Phase 1+2:** re-run the crawl, the schema scan, and Lighthouse; then wait ~28 days and pull CrUX field data (not measurable on 2026-12-16 — no data for this origin).
