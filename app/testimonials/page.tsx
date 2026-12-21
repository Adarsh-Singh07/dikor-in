"use client";

import BaseNote from "@/components/BaseNote";
import { useState } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { AGGREGATE, REVIEWS } from "@/lib/reviews";
import { DELIVERY_WINDOW_TEXT, INSTAGRAM_HANDLE } from "@/lib/catalog";

type ReviewFilter = "All" | "Pet Miniatures" | "Gifting";

function isPetReview(context: string): boolean {
  const c = context.toLowerCase();
  return c.includes("pet") || c.includes("dog") || c.includes("cat");
}

export default function TestimonialsPage() {
  const [filter, setFilter] = useState<ReviewFilter>("All");

  const leadStory = REVIEWS[0];
  const secondaryStory = REVIEWS[1];
  const thirdStory = REVIEWS[2];
  const fourthStory = REVIEWS[3];

  const remaining = REVIEWS.filter((r) => {
    if (filter === "Pet Miniatures") return isPetReview(r.context);
    if (filter === "Gifting") return !isPetReview(r.context);
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <div className="grid items-end gap-10 border-b border-charcoal/15 pb-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
            Verified Instagram Reviews
          </p>
          <h1 className="mt-3 font-display text-4xl leading-tight text-charcoal md:text-6xl">
            Delivered across India. Kept for life.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#57534E]">
            Every quote here comes directly from our Reviews highlight on {INSTAGRAM_HANDLE}. Zero paid reviews, zero edits to customer words.
          </p>
        </div>
        <div className="lg:col-span-5">
          <dl className="grid grid-cols-2 gap-6 border-t border-charcoal/15 pt-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#57534E]">Published reviews</dt>
              <dd className="mt-1 font-display text-4xl text-charcoal">{REVIEWS.length}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#57534E]">Cities delivered</dt>
              <dd className="mt-1 text-sm font-medium text-charcoal">
                {AGGREGATE.deliveredCities.join(", ")}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Featured Pet Stories paired with real miniature photography */}
      <section className="py-16 md:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="overflow-hidden border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4 lg:col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-dog.webp"
              alt="DIKOR custom dog miniature"
              width={1280}
              height={1920}
              className="aspect-[4/3] w-full object-contain"
            />
            <BaseNote src="/images/hero-dog.webp" />
          </div>
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold-dark">
              {leadStory.context} · {leadStory.date}
            </p>
            <blockquote className="mt-4 font-display text-3xl leading-snug text-charcoal md:text-4xl">
              “{leadStory.quote}”
            </blockquote>
            <p className="mt-4 text-sm font-semibold text-[#57534E]">
              @{leadStory.handle}
            </p>

            <div className="mt-10 grid gap-8 border-t border-charcoal/15 pt-8 sm:grid-cols-2">
              {[secondaryStory, thirdStory, fourthStory].slice(0, 2).map((item) => (
                <blockquote key={item.context} className="space-y-3">
                  <p className="text-base leading-relaxed text-charcoal">“{item.quote}”</p>
                  <footer className="text-xs text-[#57534E]">
                    <span className="font-semibold text-charcoal">@{item.handle}</span> · {item.context} · {item.date}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Full Archive Filter */}
      <section className="border-t border-charcoal/15 pt-14">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            title="All customer words"
            sub="Filter between pet sculptures and custom gifting pieces."
          />
          <div className="mb-12 flex flex-wrap gap-2">
            {(["All", "Pet Miniatures", "Gifting"] as ReviewFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                aria-pressed={filter === tab}
                className={`min-h-[44px] cursor-pointer rounded-sm border px-5 py-2 text-xs font-bold uppercase tracking-[0.16em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 ${
                  filter === tab
                    ? "border-charcoal bg-charcoal text-cream"
                    : "border-charcoal/20 bg-white text-charcoal-soft hover:border-charcoal"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-x-10 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
          {remaining.map((r, idx) => (
            <article key={`${r.handle ?? r.context}-${idx}`} className="border-t border-charcoal/15 pt-5">
              <div className="flex items-center justify-between gap-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-rosegold-dark">
                <span>{r.context}</span>
                <span className="text-[#57534E]">{r.date}</span>
              </div>
              <p className="mt-3 text-base leading-relaxed text-charcoal">“{r.quote}”</p>
              <p className="mt-4 text-xs text-[#57534E]">
                {r.handle ? `@${r.handle}` : "Instagram Customer"}
                {r.stars ? " · 5.0 rated" : ""}
              </p>
            </article>
          ))}
        </div>
      </section>

      <div className="mt-16 flex flex-col items-start justify-between gap-6 border-t border-charcoal/15 pt-10 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-3xl text-charcoal">Ready to start yours?</h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Hand-painted in Jalandhar. Delivery in {DELIVERY_WINDOW_TEXT}.
          </p>
        </div>
        <Link
          href="/order"
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
        >
          Order keepsake
        </Link>
      </div>
    </div>
  );
}
