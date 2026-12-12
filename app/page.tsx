"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import FaqAccordion from "@/components/FaqAccordion";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { CATEGORIES, DELIVERY_WINDOW_TEXT } from "@/lib/catalog";
import { REVIEWS } from "@/lib/reviews";

/* ---------- Hero: 75svh dark stage (no radial glow, solid ink headline, clean cutout) ---------- */
function Hero() {
  return (
    <section className="relative isolate grid min-h-[76svh] grid-rows-[1fr_auto] overflow-hidden bg-charcoal px-5 pb-6 pt-20 md:px-8">
      <p className="pointer-events-none absolute left-1/2 top-[4.75rem] z-[3] -translate-x-1/2 select-none whitespace-nowrap text-center text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-light/85">
        Custom 3D Miniatures &amp; Gifting · A Brand of Qanimo
      </p>

      <div className="relative">
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-[1] -translate-x-1/2 -translate-y-1/2 select-none text-center">
          <h1 className="font-grotesk text-[clamp(5.75rem,25vw,28rem)] font-extrabold uppercase leading-[0.84] tracking-[-0.05em] text-cream/95">
            DIKOR
          </h1>
        </div>
        <div className="pointer-events-none absolute inset-0 z-[2] flex translate-y-[8%] flex-col items-center justify-center md:translate-y-[10%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/dikor-dog-cutout.png"
            alt="DIKOR custom painted PLA dog figurine (display base sold separately under Gifting)"
            className="hero-float h-auto w-auto max-h-[46%] max-w-[44%] select-none object-contain md:max-h-[64%] md:max-w-[36%]"
            draggable={false}
          />
          <p className="mt-1 text-[10px] font-medium tracking-wider text-cream/55">
            * Base sold separately under Gifting
          </p>
        </div>
      </div>

      <div className="relative z-[3] mt-4 grid grid-cols-2 items-end gap-x-6 gap-y-5 md:grid-cols-[1fr_auto_1fr]">
        <dl className="order-2 space-y-4 md:order-1 md:col-start-1 md:row-start-1">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cream/55">Starting from</dt>
            <dd className="mt-1 font-grotesk text-lg font-semibold text-cream">₹2,600</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cream/55">Scales</dt>
            <dd className="mt-1 font-grotesk text-lg font-semibold text-cream">5&quot; &amp; 6&quot; PLA</dd>
          </div>
        </dl>

        <div className="order-1 col-span-2 w-full justify-self-stretch md:order-2 md:col-span-1 md:col-start-2 md:row-start-1 md:w-auto">
          <div className="flex items-center justify-between gap-3 whitespace-nowrap rounded-full border border-white/15 bg-charcoal/90 py-2 pl-4 pr-2 sm:justify-start sm:gap-4 sm:pl-5">
            <span className="text-xs font-semibold text-cream sm:text-sm">From ₹2,600</span>
            <span className="hidden h-4 w-px bg-white/15 sm:block" aria-hidden />
            <span className="hidden text-xs text-cream/70 sm:inline sm:text-sm">Video proof before ship</span>
            <a
              href="/order"
              className="min-h-[44px] inline-flex items-center rounded-full bg-cream px-5 py-2.5 text-xs font-bold text-charcoal transition hover:bg-white sm:text-sm"
            >
              Start your order
            </a>
          </div>
        </div>

        <dl className="order-3 space-y-4 text-right md:col-start-3 md:row-start-1">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cream/55">Personalised name</dt>
            <dd className="mt-1 font-grotesk text-lg font-semibold text-cream">Free Included</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cream/55">Delivery</dt>
            <dd className="mt-1 font-grotesk text-lg font-semibold text-cream">{DELIVERY_WINDOW_TEXT}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/* ---------- Categories: Dogs, Cats, Gifting only ---------- */
function CategoryRows() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 md:px-8 md:py-[7rem]">
      <SectionHeading
        title="Sculpted from your photos"
        sub="Fixed pricing for PLA 3D printed dogs and cats in 5-inch or 6-inch with free personalised name included, plus custom gifting and display bases on WhatsApp."
      />
      <div className="space-y-16 md:space-y-24">
        {CATEGORIES.map((c, i) => (
          <div
            key={c.key}
            className="grid items-center gap-8 md:grid-cols-2 md:gap-14"
          >
            <div className={`${i % 2 ? "md:order-2" : ""}`}>
              <div className="overflow-hidden bg-cream-dark">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.image} alt={`${c.key} by DIKOR`} className="aspect-[4/3] w-full object-cover" loading="lazy" />
              </div>
              {c.priceConfirmed && (
                <p className="mt-2 text-[11px] text-charcoal-muted">* Base sold separately under Gifting</p>
              )}
            </div>
            <div className={i % 2 ? "md:order-1" : ""}>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">{c.key}</p>
              <h3 className="mt-2 font-display text-3xl text-charcoal md:text-5xl">{c.tagline}</h3>
              <p className="mt-3 max-w-md leading-relaxed text-charcoal-muted">{c.copy}</p>
              <p className="mt-4">
                {c.priceConfirmed ? (
                  <>
                    <span className="font-display text-2xl text-gold-dark">{c.fromPrice} - ₹3,300</span>
                    <span className="block text-xs text-charcoal-muted">5-inch ₹2,600 · 6-inch ₹3,300 · Free name &amp; insured delivery included</span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-2xl text-gold-dark">Price confirmed on WhatsApp</span>
                    <span className="block text-xs text-charcoal-muted">Custom 3D gifts, name pieces &amp; standalone Display Base pedestals</span>
                  </>
                )}
              </p>
              <Link
                href={`/order?category=${encodeURIComponent(c.key)}`}
                className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-charcoal px-7 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black"
              >
                {c.cta}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Visual Craft Showcases ("Show rather than write") ---------- */
const BEST_PIECES = [
  {
    src: "/images/hero-dog.webp",
    alt: "5-inch Golden Dog miniature painted by hand",
    name: "Golden Dog · 5-inch",
    kind: "Dogs",
    price: "₹2,600",
    copy: "PLA 3D printed with hand-painted fur texture and free personalised name.",
    hasBaseCaption: true,
  },
  {
    src: "/images/cat-figurine.jpg",
    alt: "Simba ginger tabby cat miniature",
    name: "Simba · 6-inch",
    kind: "Cats",
    price: "₹3,300",
    copy: "Collector-scale tabby posture matching coat stripes and ear tilt.",
    hasBaseCaption: true,
  },
  {
    src: "/images/pets-group.webp",
    alt: "Completed Border Collie and Pug miniatures ready for dispatch",
    name: "Studio Pair · Ready to Ship",
    kind: "Dogs",
    price: "From ₹2,600",
    copy: "Approved on 360° video before insured cushioned courier packing.",
    hasBaseCaption: true,
  },
];

function BestPieces() {
  return (
    <section className="mx-auto max-w-7xl px-5 pb-20 md:px-8 md:pb-24">
      <SectionHeading
        title="Finished studio pieces"
        sub="Every figurine starts as 4 required angle photos and ships after your video sign-off."
      />
      <div className="grid gap-10 sm:grid-cols-3">
        {BEST_PIECES.map((p) => (
          <div key={p.name}>
            <div className="overflow-hidden bg-cream-dark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.alt} className="aspect-[4/3] w-full object-contain" loading="lazy" />
            </div>
            {p.hasBaseCaption && (
              <p className="mt-1.5 text-[11px] text-charcoal-muted">* Base sold separately under Gifting</p>
            )}
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.22em] text-rosegold-dark">{p.kind}</p>
            <h3 className="mt-1 font-display text-2xl text-charcoal">{p.name}</h3>
            <p className="mt-1 text-sm leading-relaxed text-charcoal-muted">{p.copy}</p>
            <p className="mt-3 font-display text-xl text-gold-dark">{p.price}</p>
            <Link href="/order" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-rosegold-dark underline">
              Order this scale
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Craft visual strip ---------- */
const VISUAL_STEPS = [
  { step: "1", title: "4 Required Angles", detail: "Front, left, right & tail view" },
  { step: "2", title: "8 Days in Studio", detail: "Sculpt, PLA print & hand-paint" },
  { step: "3", title: "360° Video Proof", detail: "Free tweaks before packing" },
  { step: "4", title: "11-17 Days Arrival", detail: "Insured courier pan-India" },
];

function CraftLine() {
  return (
    <section className="border-y border-charcoal/10 py-16 md:py-20">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-display text-3xl leading-snug text-charcoal md:text-4xl">
              Approved on video before it ever ships.
            </p>
            <p className="mt-4">
              <Link href="/how-it-works" className="text-sm font-semibold text-rosegold-dark underline">
                See the visual process &amp; size comparison
              </Link>
            </p>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-charcoal-muted">
              Jalandhar Studio · @sainirajatrs &amp; @sheetal__83
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-7">
            {VISUAL_STEPS.map((s) => (
              <div key={s.step} className="border-t-2 border-charcoal pt-3">
                <p className="font-display text-2xl text-gold-dark">{s.step}</p>
                <p className="mt-1 text-sm font-bold text-charcoal">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Reviews preview linking to /testimonials ---------- */
function Reviews() {
  const featured = REVIEWS[0];
  const more = [REVIEWS[1], REVIEWS[3]];
  return (
    <section className="bg-blush/45 py-20 md:py-[6.5rem]">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          title="Verified customer notes"
          sub={`Real feedback from ${REVIEWS.length} published stories on @dikor_in.`}
        />
        <blockquote className="max-w-4xl">
          <p className="font-display text-2xl leading-snug text-charcoal md:text-4xl">“{featured.quote}”</p>
          <footer className="mt-5 text-sm text-charcoal-muted">
            @{featured.handle} · {featured.context}, {featured.date}
          </footer>
        </blockquote>
        <ul className="mt-12 grid gap-8 md:grid-cols-2">
          {more.map((r) => (
            <li key={r.handle ?? r.context} className="border-t border-charcoal/10 pt-5">
              <p className="text-base leading-relaxed text-charcoal">“{r.quote}”</p>
              <p className="mt-3 text-xs text-charcoal-muted">
                {r.handle ? `@${r.handle} · ` : ""}
                {r.context}, {r.date}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-10">
          <Link href="/testimonials" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-rosegold-dark underline">
            Read all {REVIEWS.length} customer stories
          </Link>
        </p>
      </div>
    </section>
  );
}

/* ---------- Pricing Table + Delivery Estimator + FAQ ---------- */
const PRICES = [
  { label: "5-inch · Dog or Cat PLA miniature", price: "₹2,600" },
  { label: "6-inch · Dog or Cat PLA miniature", price: "₹3,300" },
  { label: "Gifting (custom gifts & Display Base pedestals)", price: "Confirmed on WhatsApp" },
];

function PricesAndFaq() {
  return (
    <section id="faq" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 md:px-8 md:py-[7rem]">
      <SectionHeading
        title="Transparent prices & arrival estimate"
        sub="Free personalised name and pan-India insured delivery included in every miniature. Display base sold separately under Gifting."
      />
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <dl className="divide-y divide-charcoal/10 border-y border-charcoal/15">
            {PRICES.map((p) => (
              <div key={p.label} className="flex items-baseline justify-between gap-4 py-4">
                <dt className="text-sm font-medium text-charcoal">{p.label}</dt>
                <dd className={`shrink-0 font-display text-xl ${p.price.startsWith("₹") ? "text-gold-dark" : "text-sm text-charcoal-muted"}`}>
                  {p.price}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-charcoal-muted">
            Split payment: 75% advance to start sculpting, 25% balance after 360° video approval. Ships in insured cushioned packaging (no wooden box).
          </p>
        </div>

        <div id="delivery-estimator" className="scroll-mt-24 lg:col-span-7">
          <DeliveryEstimator compact />
        </div>
      </div>

      <div className="mt-16">
        <FaqAccordion />
      </div>
      <p className="mt-12 text-center">
        <Link href="/order" className="inline-flex min-h-[44px] items-center rounded-full bg-charcoal px-7 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black">
          Start your order
        </Link>
      </p>
    </section>
  );
}

/* ---------- Sticky mobile dock ---------- */
function StickyBuyBar() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const fn = () => setShow(window.scrollY > 700);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-4 md:hidden" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
      <div className="flex items-center justify-between gap-3 rounded-full border border-white/15 bg-charcoal/95 py-2.5 pl-5 pr-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-cream">Custom miniature</p>
          <p className="text-xs font-bold text-gold-light">From ₹2,600 · {DELIVERY_WINDOW_TEXT}</p>
        </div>
        <a href="/order" className="min-h-[44px] inline-flex shrink-0 items-center rounded-full bg-cream px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-charcoal">
          Order now
        </a>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <Hero />
      <CategoryRows />
      <BestPieces />
      <CraftLine />
      <Reviews />
      <PricesAndFaq />
      <StickyBuyBar />
    </>
  );
}
