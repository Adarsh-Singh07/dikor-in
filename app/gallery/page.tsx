"use client";

import { useAuth } from "@/lib/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { inr, whatsappOrderLink } from "@/lib/catalog";
import type { DBProduct } from "@/lib/db";

const FILTERS = ["All", "Dogs", "Cats", "Gifting"] as const;
type FilterCategory = (typeof FILTERS)[number];

const reels = [
  [
    "DgFCU-PI9_w",
    "Cream Shih Tzu"
  ],
  [
    "Dfr9FXNIEdC",
    "Grey dog with a white chest"
  ],
  [
    "DghgjkoyeVJ",
    "Tan dog with white paws"
  ],
  [
    "DfNPYYPSkf2",
    "Black and white Shih Tzu"
  ],
  [
    "DhVO9QpImMT",
    "White dog with a brown patch"
  ],
  [
    "DhPouA3IyUF",
    "Shih Tzu with a red flower"
  ],
  [
    "DhHsKd-okUj",
    "Black dog with a white chest"
  ],
  [
    "DhC8SM0IWSS",
    "Black dog with a red collar"
  ],
  [
    "Dg7T5mOSG7Z",
    "Dark grey dog with a white chest"
  ],
  [
    "Dgmc4vhyGDd",
    "Ginger dog"
  ]
] as const;

function normalizeCategory(cat: string): Exclude<FilterCategory, "All"> {
  if (cat === "Dogs" || cat === "Cats" || cat === "Gifting") return cat;
  if (cat.toLowerCase() === "pets") return "Dogs";
  return "Gifting";
}

export default function GalleryPage() {
  const { me, loading } = useAuth();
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



  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 pt-20 md:px-8 md:pt-28 min-[960px]:pb-24">
      <div className="mb-5 max-w-2xl sm:mb-9">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
          Studio Gallery · DIKOR
        </p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-charcoal sm:text-4xl md:text-5xl">
          From our studio
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
          Explore pet miniatures and custom gifts, 3D printed in PLA and hand-painted in Jalandhar.
        </p>
        <div className="mt-5 h-px w-20 bg-gold" />
      </div>

      <div role="group" aria-label="Filter gallery" className="help-dock z-20 grid grid-cols-4 gap-1 bg-cream max-[959px]:sticky max-[959px]:border-t max-[959px]:border-charcoal/15 sm:gap-3 min-[960px]:mb-10 min-[960px]:flex">
        {FILTERS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setFilter(c);
              // A shorter result list can leave the viewport on the footer.
              requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
            }}
            aria-pressed={filter === c}
            className={`min-h-[44px] cursor-pointer rounded-lg border px-1 py-2 text-xs font-semibold sm:px-6 sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 ${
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

      {(filter==="All"||filter==="Dogs")&&
        <section className="mb-10">
          <h2 className="font-display text-2xl mb-1">Miniatures in hand</h2>
          <p className="mb-4 text-sm text-charcoal-soft">Select a photo to watch the original reel on @dikor_in.</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3 gap-y-5">
            {reels.map(([id,name])=><a key={id} href={"https://www.instagram.com/dikor_in/reel/"+id+"/"} target="_blank" rel="noreferrer" className="group">
              <div className="aspect-[335/294] overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element -- small precompressed reel stills */}
                <img src={"/studio/"+id+".jpg"} alt={name+" miniature"} width={335} height={294} loading="lazy"
                  className="w-full h-full object-cover" style={id==="DhVO9QpImMT"?{transform:"scale(1.08)",transformOrigin:"center top"}:undefined}/>
              </div>
              <span className="block mt-2 text-sm font-medium group-hover:underline">{name} ↗</span>
            </a>)}
          </div>
        </section>}
      {/* Available to order from /api/products */}
      {(loadingLive || filteredLive.length > 0) && (
        <section className="mb-14">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl text-charcoal md:text-3xl">
              Available to order
            </h2>
            <p className="text-xs text-[#57534E]">
              {loadingLive ? "Loading current pieces..." : `${filteredLive.length} ${filteredLive.length === 1 ? "piece" : "pieces"}`}
            </p>
          </div>

          {loadingLive ? (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((slot) => (
                <div key={slot} className="rounded-sm border border-charcoal/10 bg-white p-4">
                  <div className="h-36 w-full sm:aspect-[4/3] sm:h-auto rounded-sm bg-[#F3ECE1]" />
                  <div className="mt-4 h-5 w-2/3 rounded-sm bg-[#FAF7F2]" />
                  <div className="mt-2 h-4 w-full rounded-sm bg-[#FAF7F2]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-x-6 gap-y-6 sm:gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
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
                const priceSummary = hasPrice ? `From ${inr(minPrice)}` : "WhatsApp quote";

                return (
                  <article key={p.id} className="flex flex-col justify-between border-t border-charcoal/15 pt-5">
                    <div>
                      <div className="overflow-hidden rounded-xl border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p.imageUrl || "/images/decor.webp"}
                          alt={p.title}
                          width={800}
                          height={600}
                          className="h-36 w-full sm:aspect-[4/3] sm:h-auto bg-[#F3ECE1] object-contain"
                          loading="lazy"
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.18em]">
                        <span className="text-gold-dark">{p.category}</span>
                        <span className="text-[#57534E]">{priceSummary}</span>
                      </div>
                      <h3 className="mt-1 font-display text-xl sm:text-2xl text-charcoal"><Link className="hover:underline" href={["Dogs","Cats","Gifting"].includes(p.category)?"/keepsakes/"+p.category.toLowerCase():"/order"}>{p.title}</Link></h3>
                      <p className="mt-1 text-sm text-[#57534E]">
                        {p.description || p.tagline || "Custom crafted in our Jalandhar studio."}
                      </p>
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

      <div className="mt-8 flex flex-wrap gap-3 border-t border-charcoal/15 pt-6">
        {!loading && !me && (
          <Link href="/testimonials" className="inline-flex min-h-11 items-center px-4 text-sm font-semibold underline">
            Read testimonials
          </Link>
        )}
          <Link
            href="/order"
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm bg-charcoal px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            Start Your Order
          </Link>
      </div>
    </div>
  );
}
