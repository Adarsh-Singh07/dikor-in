"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui";
import { JsonLd } from "@/components/JsonLd";
import { scrollToId } from "@/components/LenisProvider";
import FaqAccordion from "@/components/FaqAccordion";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { CATEGORIES, DELIVERY_WINDOW_TEXT, FAQS, productPrice } from "@/lib/catalog";
import type { DBProduct } from "@/lib/db";
import { REVIEWS } from "@/lib/reviews";
function Hero() {
  return (
    <section className="flex min-h-[76svh] md:min-h-[85svh] flex-col items-center justify-center gap-5 bg-charcoal px-4 pb-9 pt-24 text-center text-cream">
      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-light">
        DIKOR · A brand of Qanimo
      </p>
      <div className="relative isolate flex w-full items-center justify-center">
        <span
          aria-hidden
          className="absolute top-[40%] -translate-y-1/2 select-none font-grotesk text-[min(28vw,16.5rem,34svh)] font-extrabold leading-none tracking-[-0.05em]"
        >
          DIKOR
        </span>
        <Image
          src="/images/dikor-dog-cutout.webp"
          alt="Hand-painted dog miniature"
          width={547}
          height={780}
          priority
          sizes="(max-width: 600px) 34vw, 220px"
          className="hero-float relative h-[min(41vw,33svh,265px)] w-auto select-none object-contain drop-shadow-xl"
          draggable={false}
        />
      </div>
      <h1 className="text-sm font-medium sm:text-base">Hand-painted pet miniatures from your photos</h1>
      <Link
        href="/order"
        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md bg-cream px-8 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal transition-colors duration-150 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-charcoal"
      >
        Order Yours
      </Link>
      <button
        type="button"
        onClick={() => scrollToId("categories-scene")}
        aria-label="Explore collections — scroll to sculpted categories"
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light transition-colors hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
      >
        <span>Explore collections</span>
        <span aria-hidden="true">↓</span>
      </button>
    </section>
  );
}
/* ---------- Categories / Live Studio Catalog: Dogs, Cats, Gifting ---------- */
const FALLBACK_PRODUCT_IDS: Record<string, string> = {
  Dogs: "prod_dogs",
  Cats: "prod_cats",
  Gifting: "prod_gifting",
};

function CategoryRows({ products }: { products: DBProduct[] | null }) {
  const rows =
    products?.map((p) => ({
      id: p.id,
      title: p.title,
      image: p.imageUrl,
      price: productPrice(p),
    })) ??
    CATEGORIES.map((c) => ({
      id: FALLBACK_PRODUCT_IDS[c.key],
      title: c.title,
      image: c.image,
      price: c.priceConfirmed ? "Choose size" : "WhatsApp quote",
    }));
  return (
    <section id="categories-scene" className="mx-auto max-w-5xl scroll-mt-16 px-4 py-10 md:py-16">
      <h2 className="mb-5 font-display text-3xl text-charcoal sm:text-4xl">Choose a keepsake</h2>
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-5">
        {rows.map((item) => (
          <Link
            key={item.id}
            href={`/order?product=${encodeURIComponent(item.id)}`}
            className="group flex min-w-0 items-center gap-4 rounded-xl border border-charcoal/10 bg-white/60 p-2.5 hover:border-rosegold-dark sm:block sm:p-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.image || "/images/decor.webp"}
              alt=""
              className="h-24 w-24 shrink-0 rounded-lg object-contain sm:aspect-square sm:h-auto sm:w-full"
            />
            <div className="min-w-0 break-words sm:pt-4">
              <h3 className="font-display text-xl leading-tight sm:text-2xl">{item.title}</h3>
              <p className="mt-1 text-sm font-medium text-rosegold-dark">{item.price}</p>
              <span className="mt-2 inline-block text-xs font-semibold group-hover:underline">
                Order now →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function CraftLine() {
  return (
    <section className="border-y border-charcoal/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-6">
        <div>
          <h2 className="font-display text-2xl">Preview before dispatch</h2>
          <p className="mt-1 text-sm">We’ll send a video on WhatsApp for your approval.</p>
        </div>
        <Link
          href="/how-to-order"
          className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
        >
          How to order
        </Link>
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

function PricesAndFaq() {
  return (
    <section id="faq" className="mx-auto grid max-w-5xl scroll-mt-24 gap-8 px-5 py-12 md:grid-cols-2">
      <div>
        <h2 className="mb-4 font-display text-3xl">Common questions</h2>
        <FaqAccordion />
      </div>
      <div id="delivery-estimator" className="scroll-mt-24">
        <DeliveryEstimator compact />
      </div>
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
          <p className="text-xs font-bold text-gold-light">Delivery in {DELIVERY_WINDOW_TEXT}</p>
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
  const [liveProducts, setLiveProducts] = useState<DBProduct[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.products)) return;
        const activeOnly = data.products.filter(
          (p: DBProduct) => p && p.id !== "prod_base" && p.isActive !== false,
        );
        setLiveProducts(activeOnly);
      })
      .catch(() => {
        // Keep SSR fallback categories on network error
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />
      <Hero />
      <CategoryRows products={liveProducts} />
      <CraftLine />
      <Reviews />
      <PricesAndFaq />
      <StickyBuyBar />
    </>
  );
}
