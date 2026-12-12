"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { scrollToId } from "@/components/LenisProvider";
import FaqAccordion from "@/components/FaqAccordion";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { CATEGORIES, DELIVERY_WINDOW_TEXT } from "@/lib/catalog";
import { REVIEWS } from "@/lib/reviews";

/* ---------- Hero: full 100dvh espresso stage so Scene 2 never peeks ---------- */
function Hero() {
  return (
    <section className="relative isolate flex min-h-[100dvh] flex-col justify-between overflow-hidden bg-charcoal px-5 pb-6 pt-20 text-cream md:px-8 md:pb-8 md:pt-24">
      <p className="relative z-[3] text-center text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-light">
        DIKOR · A BRAND OF QANIMO
      </p>

      <div className="relative my-2 flex flex-1 flex-col items-center justify-center">
        <div
          className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center select-none"
          aria-hidden="true"
        >
          <span className="font-grotesk text-[clamp(5.25rem,23vw,16.5rem)] font-extrabold uppercase leading-[0.84] tracking-[-0.05em] text-cream/95">
            DIKOR
          </span>
        </div>

        <h1 className="sr-only">DIKOR Custom 3D Printed and Hand-Painted Pet Miniatures</h1>

        <div className="relative z-[2] flex translate-y-[3%] flex-col items-center justify-center pb-3 md:translate-y-[4%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/dikor-dog-cutout.png"
            alt="DIKOR custom painted PLA dog figurine (display base sold separately under Gifting)"
            width={1011}
            height={1441}
            fetchPriority="high"
            className="hero-float h-[34dvh] max-h-[340px] w-auto select-none object-contain sm:h-[38dvh] md:h-[42dvh] md:max-h-[390px]"
            draggable={false}
          />
          <p className="mt-2 rounded-sm bg-charcoal/85 px-2.5 py-0.5 text-center text-[11px] font-medium tracking-wider text-cream/85">
            * Base sold separately under Gifting
          </p>
        </div>
      </div>

      <div className="relative z-[3] mx-auto flex w-full max-w-3xl flex-col items-center gap-3 text-center">
        <p className="text-sm font-medium text-cream/95 sm:text-base">
          Custom PLA 3D printed &amp; hand-painted from 4 photos
        </p>

        <Link
          href="/order"
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-cream px-8 py-3 text-xs font-bold uppercase tracking-[0.16em] text-charcoal transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-charcoal"
        >
          Start Your Order
        </Link>

        <p className="w-full max-w-xl border-t border-cream/15 pt-3 text-xs font-medium tracking-wide text-cream/85 sm:text-sm">
          5&quot; ₹2,600 · 6&quot; ₹3,300 · Free Name Included · 11-17d Delivery
        </p>

        <button
          type="button"
          onClick={() => scrollToId("categories-scene")}
          aria-label="Scroll to sculpted categories"
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light transition-colors hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
        >
          <span>Explore collections</span>
          <span aria-hidden="true">↓</span>
        </button>
      </div>
    </section>
  );
}

/* ---------- Categories: Dogs, Cats, Gifting only ---------- */
function CategoryRows() {
  return (
    <section
      id="categories-scene"
      className="mx-auto max-w-7xl scroll-mt-20 px-5 py-20 md:px-8 md:py-[6.5rem]"
    >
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
              <div className="overflow-hidden border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.image}
                  alt={`${c.key} by DIKOR`}
                  className="aspect-[4/3] w-full object-contain"
                  loading="lazy"
                />
              </div>
              {c.priceConfirmed && (
                <p className="mt-2 text-[11px] text-[#57534E]">* Base sold separately under Gifting</p>
              )}
            </div>
            <div className={i % 2 ? "md:order-1" : ""}>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">{c.key}</p>
              <h3 className="mt-2 font-display text-3xl text-charcoal md:text-5xl">{c.tagline}</h3>
              <p className="mt-3 max-w-md leading-relaxed text-[#57534E]">{c.copy}</p>
              <p className="mt-4">
                {c.priceConfirmed ? (
                  <>
                    <span className="font-display text-2xl text-gold-dark">{c.fromPrice} - ₹3,300</span>
                    <span className="block text-xs text-[#57534E]">
                      5-inch ₹2,600 · 6-inch ₹3,300 · Free name &amp; insured delivery
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-display text-2xl text-gold-dark">Price confirmed on WhatsApp</span>
                    <span className="block text-xs text-[#57534E]">
                      Custom 3D gifts, name pieces &amp; standalone Display Base pedestals
                    </span>
                  </>
                )}
              </p>
              <Link
                href={`/order?category=${encodeURIComponent(c.key)}`}
                className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center rounded-sm bg-charcoal px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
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
            <div className="overflow-hidden border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.src}
                alt={p.alt}
                className="aspect-square w-full object-contain"
                loading="lazy"
              />
            </div>
            {p.hasBaseCaption && (
              <p className="mt-1.5 text-[11px] text-[#57534E]">* Base sold separately under Gifting</p>
            )}
            <p className="mt-3 text-xs font-semibold uppercase tracking-[0.22em] text-rosegold-dark">{p.kind}</p>
            <h3 className="mt-1 font-display text-2xl text-charcoal">{p.name}</h3>
            <p className="mt-1 text-sm leading-relaxed text-[#57534E]">{p.copy}</p>
            <p className="mt-3 font-display text-xl text-gold-dark">{p.price}</p>
            <Link
              href="/order"
              className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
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
  { step: "1", title: "4 Craft Angles", detail: "Front, left, right & tail view" },
  { step: "2", title: "8 Days Studio", detail: "Sculpt, PLA print & hand-paint" },
  { step: "3", title: "360° Video Proof", detail: "Free tweaks before packing" },
  { step: "4", title: "11-17d Arrival", detail: "Insured courier pan-India" },
];

function CraftLine() {
  return (
    <section className="border-y border-charcoal/10 py-16 md:py-20">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl leading-snug text-charcoal md:text-4xl">
              Approved on video before it ever ships.
            </h2>
            <p className="mt-3">
              <Link
                href="/how-it-works"
                className="inline-flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
              >
                See the visual craft flow &amp; size comparison
              </Link>
            </p>
            <p className="mt-3 text-xs uppercase tracking-[0.18em] text-[#57534E]">
              Jalandhar Studio · @sainirajatrs &amp; @sheetal__83
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-7">
            {VISUAL_STEPS.map((s) => (
              <div key={s.step} className="border-t-2 border-charcoal pt-3">
                <p className="font-display text-2xl text-gold-dark">{s.step}</p>
                <p className="mt-1 text-sm font-bold text-charcoal">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{s.detail}</p>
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
          <footer className="mt-5 text-sm text-[#57534E]">
            @{featured.handle} · {featured.context}, {featured.date}
          </footer>
        </blockquote>
        <ul className="mt-12 grid gap-8 md:grid-cols-2">
          {more.map((r) => (
            <li key={r.handle ?? r.context} className="border-t border-charcoal/10 pt-5">
              <p className="text-base leading-relaxed text-charcoal">“{r.quote}”</p>
              <p className="mt-3 text-xs text-[#57534E]">
                {r.handle ? `@${r.handle} · ` : ""}
                {r.context}, {r.date}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-10">
          <Link
            href="/testimonials"
            className="inline-flex min-h-[44px] cursor-pointer items-center text-sm font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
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
                <dd
                  className={`shrink-0 font-display text-xl ${
                    p.price.startsWith("₹") ? "text-gold-dark" : "text-sm text-[#57534E]"
                  }`}
                >
                  {p.price}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-[#57534E]">
            Split payment: 75% advance to start sculpting, 25% balance after 360° video approval. Ships in insured cushioned packaging.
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
        <Link
          href="/order"
          className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm bg-charcoal px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
        >
          Start Your Order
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
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-4 md:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center justify-between gap-3 rounded-sm border border-cream/20 bg-charcoal/95 py-2 pl-4 pr-2 shadow-card">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-cream">Custom miniature</p>
          <p className="text-xs font-bold text-gold-light">From ₹2,600 · {DELIVERY_WINDOW_TEXT}</p>
        </div>
        <Link
          href="/order"
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-sm bg-cream px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] text-charcoal transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
        >
          Order now
        </Link>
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
