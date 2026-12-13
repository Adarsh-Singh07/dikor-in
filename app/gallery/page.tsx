"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { inr, whatsappOrderLink } from "@/lib/catalog";
import type { DBProduct } from "@/lib/db";

const FILTERS = ["All", "Dogs", "Cats", "Gifting"] as const;
type FilterCategory = (typeof FILTERS)[number];

interface Piece {
  category: Exclude<FilterCategory, "All">;
  title: string;
  note: string;
  image: string;
  scale: string;
  baseCaption?: boolean;
  quoteMessage?: string;
}

const PIECES: Piece[] = [
  {
    category: "Dogs",
    title: "Golden Retriever · Hand-Painted PLA",
    note: "Free personalised name & insured delivery included · ₹2,600 (5-inch) / ₹3,300 (6-inch)",
    image: "/images/hero-dog.webp",
    scale: "5-inch & 6-inch",
    baseCaption: true,
  },
  {
    category: "Dogs",
    title: "Dog Side Profile Reference",
    note: "Clear front, left, right & tail photos help sculptors match exact fur markings",
    image: "/images/dog-figurine.jpg",
    scale: "Photo guide",
  },
  {
    category: "Dogs",
    title: "Border Collie & Pug Studio Set",
    note: "Approved on 360-degree video before insured cushioned courier packing (11-17 days delivery)",
    image: "/images/pets-group.webp",
    scale: "5-inch & 6-inch",
    baseCaption: true,
  },
  {
    category: "Cats",
    title: "Simba · Ginger Tabby Cat",
    note: "Hand-painted PLA coat stripes with free personalised name · ₹2,600 (5-inch) / ₹3,300 (6-inch)",
    image: "/images/cat-figurine-card.jpg",
    scale: "5-inch & 6-inch",
    baseCaption: true,
  },
  {
    category: "Cats",
    title: "Simba · Collector Angle",
    note: "Fine feline posture and whisker detailing approved on 360° video before shipping",
    image: "/images/cat-figurine.jpg",
    scale: "6-inch",
  },
  {
    category: "Gifting",
    title: "Display Base Pedestal (Add-On)",
    note: "Standalone custom Display Base pedestal sized for 5-inch & 6-inch pet miniatures · Sold separately under Gifting",
    image: "/images/hero-dog.webp",
    scale: "Fits 5\" & 6\"",
    quoteMessage: "Hi DIKOR! I would like a quote for a standalone Display Base Pedestal for my pet miniature.",
  },
  {
    category: "Gifting",
    title: "Personalised Sculptural Gifting",
    note: "Custom 3D trays, keepsake signs, and bespoke gifts · Price confirmed on WhatsApp",
    image: "/images/decor.webp",
    scale: "Made to quote",
    quoteMessage: "Hi DIKOR! I would like to inquire about custom sculptural gifting.",
  },
];

function normalizeCategory(cat: string): Exclude<FilterCategory, "All"> {
  if (cat === "Dogs" || cat === "Cats" || cat === "Gifting") return cat;
  if (cat.toLowerCase() === "pets") return "Dogs";
  return "Gifting";
}

export default function GalleryPage() {
  const [filter, setFilter] = useState<FilterCategory>("All");
  const [liveProducts, setLiveProducts] = useState<DBProduct[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [liveError, setLiveError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Unable to load live studio catalog");
        return res.json();
      })
      .then((data) => {
        if (!active || !data || !Array.isArray(data.products)) return;
        setLiveProducts(data.products.filter((p: DBProduct) => p && p.isActive !== false));
      })
      .catch(() => {
        if (active) setLiveError("Showing studio highlight pieces while live catalog reconnects.");
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredLive =
    filter === "All"
      ? liveProducts
      : liveProducts.filter((p) => normalizeCategory(p.category) === filter);

  const shownHighlights = filter === "All" ? PIECES : PIECES.filter((p) => p.category === filter);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
          Studio Gallery · DIKOR
        </p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-charcoal sm:text-4xl md:text-5xl">
          Finished pieces from Jalandhar.
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
          PLA 3D printed and hand-painted dog and cat miniatures, Display Base pedestals, and custom gifting keepsakes.
        </p>
        <div className="mt-5 h-px w-20 bg-gold" />
      </div>

      <div className="mb-10 flex flex-wrap gap-3">
        {FILTERS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            aria-pressed={filter === c}
            className={`min-h-[44px] cursor-pointer rounded-sm border px-6 py-2 text-xs font-bold uppercase tracking-[0.16em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 ${
              filter === c
                ? "border-charcoal bg-charcoal text-cream"
                : "border-charcoal/20 bg-white text-charcoal-soft hover:border-charcoal"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {liveError && (
        <p role="status" className="mb-6 rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-4 py-2.5 text-xs font-medium text-[#6D5218]">
          {liveError}
        </p>
      )}

      {/* Live Studio Catalog from /api/products */}
      {(loadingLive || filteredLive.length > 0) && (
        <section className="mb-14">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl text-charcoal md:text-3xl">
              Live Studio Catalog
            </h2>
            <p className="text-xs text-[#57534E]">
              {loadingLive ? "Loading current pieces..." : `${filteredLive.length} active item(s)`}
            </p>
          </div>

          {loadingLive ? (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((slot) => (
                <div key={slot} className="rounded-sm border border-charcoal/10 bg-white p-4">
                  <div className="aspect-[4/3] w-full rounded-sm bg-[#F3ECE1]" />
                  <div className="mt-4 h-5 w-2/3 rounded-sm bg-[#FAF7F2]" />
                  <div className="mt-2 h-4 w-full rounded-sm bg-[#FAF7F2]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {filteredLive.map((p) => {
                const cat = normalizeCategory(p.category);
                const pricedSizes = (p.sizes || []).filter(
                  (s) => typeof s.price === "number" && Number.isFinite(s.price) && s.price > 0
                );
                const hasPrice = p.basePrice > 0 || pricedSizes.length > 0;
                const minPrice =
                  pricedSizes.length > 0
                    ? Math.min(...pricedSizes.map((s) => Number(s.price)))
                    : p.basePrice;
                const maxPrice =
                  pricedSizes.length > 0
                    ? Math.max(...pricedSizes.map((s) => Number(s.price)))
                    : p.basePrice;
                const priceSummary =
                  pricedSizes.length > 0
                    ? minPrice === maxPrice
                      ? inr(minPrice)
                      : `From ${inr(minPrice)}`
                    : p.basePrice > 0
                      ? inr(p.basePrice)
                      : "Made to quote";

                return (
                  <article key={p.id} className="flex flex-col justify-between border-t border-charcoal/15 pt-5">
                    <div>
                      <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.imageUrl || "/images/decor.webp"}
                          alt={p.title}
                          width={800}
                          height={600}
                          className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
                          loading="lazy"
                        />
                      </div>
                      {(cat === "Dogs" || cat === "Cats") && (
                        <p className="mt-1.5 text-[11px] text-[#57534E]">* Base sold separately under Gifting</p>
                      )}
                      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.18em]">
                        <span className="text-gold-dark">{p.category}</span>
                        <span className="text-[#57534E]">{priceSummary}</span>
                      </div>
                      <h3 className="mt-1 font-display text-2xl text-charcoal">{p.title}</h3>
                      <p className="mt-1 text-sm text-[#57534E]">
                        {p.description || p.tagline || "Custom crafted in our Jalandhar studio."}
                      </p>
                      {pricedSizes.length > 0 && (
                        <p className="mt-2 text-xs font-medium text-charcoal">
                          {pricedSizes.map((s) => `${s.label}: ${inr(Number(s.price))}`).join(" · ")}
                        </p>
                      )}
                    </div>

                    <div className="mt-4">
                      {hasPrice ? (
                        <Link
                          href={`/order?product=${encodeURIComponent(p.id)}`}
                          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
                        >
                          Order This Item
                        </Link>
                      ) : (
                        <a
                          href={whatsappOrderLink(`Hi DIKOR! I would like a quote for ${p.title}.`)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] cursor-pointer items-center text-xs font-bold uppercase tracking-wider text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Quote on WhatsApp
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Static Studio Craft Highlights */}
      <section>
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl text-charcoal md:text-3xl">
            Studio Craft Highlights
          </h2>
          <p className="text-xs text-[#57534E]">{shownHighlights.length} showcase piece(s)</p>
        </div>

        {shownHighlights.length === 0 ? (
          <div className="rounded-sm border border-charcoal/15 bg-white p-8 text-center">
            <p className="font-display text-xl text-charcoal">No showcase highlights in this filter</p>
            <button
              type="button"
              onClick={() => setFilter("All")}
              className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-charcoal/20 bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Show All Pieces
            </button>
          </div>
        ) : (
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {shownHighlights.map((p, i) => (
              <div key={`${p.title}-${i}`} className="border-t border-charcoal/15 pt-5">
                <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.image}
                    alt={p.title}
                    width={800}
                    height={600}
                    className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
                    loading="lazy"
                  />
                </div>
                {p.baseCaption && (
                  <p className="mt-1.5 text-[11px] text-[#57534E]">* Base sold separately under Gifting</p>
                )}
                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.18em]">
                  <span className="text-gold-dark">{p.category}</span>
                  <span className="text-[#57534E]">{p.scale}</span>
                </div>
                <h3 className="mt-1 font-display text-2xl text-charcoal">{p.title}</h3>
                <p className="mt-1 text-sm text-[#57534E]">{p.note}</p>
                {p.quoteMessage && (
                  <a
                    href={whatsappOrderLink(p.quoteMessage)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex min-h-[44px] cursor-pointer items-center text-xs font-bold uppercase tracking-wider text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    Quote on WhatsApp
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-charcoal/15 pt-10 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-charcoal">
            Want to read customer reactions?
          </p>
          <p className="text-xs text-[#57534E]">
            See verified Instagram reviews from Mumbai, New Delhi, Jammu, Assam, and Kanpur.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/testimonials"
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Read testimonials
          </Link>
          <Link
            href="/order"
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm bg-charcoal px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            Start Your Order
          </Link>
        </div>
      </div>
    </div>
  );
}
