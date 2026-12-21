"use client";

import BaseNote from "@/components/BaseNote";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowUpRight, Video } from "lucide-react";
import { useAuth } from "@/lib/client";
import { JsonLd } from "@/components/JsonLd";
import { scrollToId } from "@/components/LenisProvider";
import FaqAccordion from "@/components/FaqAccordion";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { CATEGORIES, DELIVERY_WINDOW_TEXT, FAQS, productPrice } from "@/lib/catalog";
import type { DBProduct } from "@/lib/db";
import { REVIEWS } from "@/lib/reviews";
function Hero() {
  return (
    <section className="store-hero flex flex-col items-center justify-center gap-[clamp(12px,2.5svh,24px)] bg-charcoal px-4 text-center text-cream">
      <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-gold-light">
        DIKOR · A brand of Qanimo
      </p>
      <div className="flex w-full flex-col items-center">
        <span
          aria-hidden
          className="select-none font-grotesk text-[min(30vw,14rem,18svh)] font-extrabold leading-[0.88] tracking-[-0.05em]"
        >
          DIKOR
        </span>
        <Image
          src="/images/dikor-dog-cutout.webp"
          alt="Hand-painted dog miniature"
          width={547}
          height={780}
          priority
          sizes="(max-width: 600px) 42vw, 260px"
          className="hero-float relative -mt-[min(5vw,3svh)] h-[min(53vw,30svh,310px)] w-auto select-none object-contain drop-shadow-xl"
          draggable={false}
        />
        <BaseNote src="/images/dikor-dog-cutout.webp" dark />
      </div>
      <h1 className="max-w-[26ch] text-balance text-base font-medium leading-snug sm:max-w-none sm:text-lg">
        Hand-painted pet miniatures from your photos
      </h1>
      <Link
        href="/order"
        className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-md bg-cream px-8 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-charcoal transition-colors duration-150 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light focus-visible:ring-offset-2 focus-visible:ring-offset-charcoal"
      >
        Order Yours
      </Link>
      <button
        type="button"
        onClick={() => scrollToId("categories-scene")}
        aria-label="Explore collections"
        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-gold-light transition-colors hover:text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-light"
      >
        <span>Explore collections</span>
        <ArrowDown size={14} aria-hidden />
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
    <section id="categories-scene" className="mx-auto max-w-5xl scroll-mt-16 px-4 py-7 md:py-16">
      <h2 className="mb-4 font-display text-2xl text-charcoal sm:text-4xl">Choose a keepsake</h2>
      <div className="grid gap-2 sm:grid-cols-3 sm:gap-5">
        {rows.map((item) => (
          <Link
            key={item.id}
            href={`/order?product=${encodeURIComponent(item.id)}`}
            className="group flex min-w-0 items-center gap-3 rounded-xl border border-charcoal/10 bg-white/60 p-2 hover:border-rosegold-dark sm:block sm:p-4"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.image || "/images/decor.webp"}
              alt=""
              className="h-20 w-20 shrink-0 rounded-lg object-contain sm:aspect-square sm:h-auto sm:w-full"
            />
            <div className="min-w-0 break-words sm:pt-4">
              <h3 className="font-display text-lg leading-tight sm:text-2xl">{item.title}</h3>
              <p className="mt-1 text-sm font-medium text-rosegold-dark">{item.price}</p>
              <BaseNote src={item.image} />
              <span className="mt-1 inline-block text-xs font-semibold group-hover:underline">
                Order now →
              </span>
            </div>
          </Link>
        ))}
      </div>
      <Link
        href="/gallery"
        className="group mt-4 flex items-center justify-between gap-2 overflow-hidden rounded-xl bg-charcoal text-cream focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
      >
        <div className="py-4 pl-4 sm:pl-7">
          <h2 className="font-display text-xl leading-tight sm:text-3xl">Made in our studio</h2>
          <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-gold-light sm:text-sm">
            Explore the gallery <ArrowUpRight size={16} aria-hidden />
          </span>
        </div>
        <div className="relative w-[35%] shrink-0 self-stretch sm:w-2/5">
          <Image src="/images/process-painting.webp" fill sizes="(max-width: 900px) 35vw, 400px"
            className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" alt="" />
          <div className="absolute inset-0 bg-gradient-to-r from-charcoal via-transparent to-transparent" />
        </div>
      </Link>
    </section>
  );
}

function CraftLine() {
  return (
    <section className="border-y border-charcoal/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-4 max-sm:pr-[4.25rem]">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl sm:text-2xl">
            <Video aria-hidden size={18} className="text-rosegold-dark" /> Your first look
          </h2>
          <p className="mt-1 text-sm">
            We’ll send a 360° video on WhatsApp. Approve your miniature or ask for changes before we ship.
          </p>
          <p className="mt-2 text-xs font-semibold text-rosegold-dark">Delivery in {DELIVERY_WINDOW_TEXT}</p>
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
    <section className="bg-blush/45 py-8 md:py-16">
      <div className="mx-auto max-w-5xl px-4">
        <h2 className="mb-5 font-display text-2xl sm:text-4xl">Customer stories</h2>
        <blockquote className="max-w-4xl">
          <p className="font-display text-xl leading-snug text-charcoal md:text-4xl">“{featured.quote}”</p>
          <footer className="mt-5 text-sm text-[#57534E]">
            @{featured.handle} · {featured.context}, {featured.date}
          </footer>
        </blockquote>
        <ul className="mt-6 grid gap-5 md:grid-cols-2">
          {more.map((r) => (
            <li key={r.handle ?? r.context} className="border-t border-charcoal/10 pt-5">
              <p className="text-sm leading-relaxed text-charcoal sm:text-base">“{r.quote}”</p>
              <p className="mt-3 text-xs text-[#57534E]">
                {r.handle ? `@${r.handle} · ` : ""}
                {r.context}, {r.date}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4">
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
export default function HomePage() {
  const { me, loading } = useAuth();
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
        if (activeOnly.length) setLiveProducts(activeOnly);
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
      {!loading && !me && <Reviews />}
      <PricesAndFaq />
    </>
  );
}
