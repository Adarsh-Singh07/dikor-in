"use client";

import { useState } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";

const FILTERS = ["All", "Dogs", "Cats", "Gifting"] as const;

interface Piece {
  category: Exclude<(typeof FILTERS)[number], "All">;
  title: string;
  note: string;
  image: string;
  scale: string;
}

const PIECES: Piece[] = [
  {
    category: "Dogs",
    title: "Golden Retriever · Hand-Painted",
    note: "Walnut plinth with engraved brass plaque · ₹2,600 (5-inch) / ₹3,300 (6-inch)",
    image: "/images/hero-dog.webp",
    scale: "5-inch & 6-inch",
  },
  {
    category: "Dogs",
    title: "Dog Reference Photo Example",
    note: "Clear front & side shots like this let sculptors match exact fur markings",
    image: "/images/dog-figurine.jpg",
    scale: "Photo guide",
  },
  {
    category: "Dogs",
    title: "Border Collie & Pug Studio Set",
    note: "Ready for 360-degree video approval and cushioned dispatch",
    image: "/images/pets-group.webp",
    scale: "5-inch & 6-inch",
  },
  {
    category: "Cats",
    title: "Simba · Ginger Tabby Cat",
    note: "Hand-painted coat stripes on plinth · ₹2,600 (5-inch) / ₹3,300 (6-inch)",
    image: "/images/cat-figurine-card.jpg",
    scale: "5-inch & 6-inch",
  },
  {
    category: "Cats",
    title: "Simba · Collector Angle",
    note: "Fine feline posture and whisker sculpting approved before shipping",
    image: "/images/cat-figurine.jpg",
    scale: "6-inch",
  },
  {
    category: "Gifting",
    title: "Personalised Sculptural Gifting",
    note: "Custom trays, vases, and name keepsakes · Price confirmed on WhatsApp",
    image: "/images/decor.webp",
    scale: "Made to quote",
  },
];

export default function GalleryPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const shown = filter === "All" ? PIECES : PIECES.filter((p) => p.category === filter);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <SectionHeading
        title="Studio gallery"
        sub="Finished dog and cat miniatures plus custom gifting keepsakes from our Jalandhar bench."
      />

      <div className="mb-10 flex flex-wrap gap-3">
        {FILTERS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setFilter(c)}
            className={`min-h-[44px] border px-6 py-2 text-xs font-bold uppercase tracking-[0.16em] transition ${
              filter === c
                ? "border-charcoal bg-charcoal text-cream"
                : "border-charcoal/15 bg-white text-charcoal-soft hover:border-charcoal"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p, i) => (
          <div key={`${p.title}-${i}`} className="border-t border-charcoal/15 pt-5">
            <div className="overflow-hidden bg-cream-dark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt={p.title} className="aspect-[4/3] w-full object-cover" loading="lazy" />
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.18em]">
              <span className="text-gold-dark">{p.category}</span>
              <span className="text-charcoal-muted">{p.scale}</span>
            </div>
            <h3 className="mt-1 font-display text-2xl text-charcoal">{p.title}</h3>
            <p className="mt-1 text-sm text-charcoal-muted">{p.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-charcoal/15 pt-10 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-charcoal">
            Want to read customer reactions?
          </p>
          <p className="text-xs text-charcoal-muted">
            See verified Instagram reviews from Mumbai, New Delhi, Jammu, Assam, and Kanpur.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/testimonials"
            className="inline-flex min-h-[44px] items-center border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition hover:border-charcoal"
          >
            Read testimonials
          </Link>
          <Link
            href="/order"
            className="inline-flex min-h-[44px] items-center rounded-full bg-charcoal px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-cream transition hover:bg-black"
          >
            Start order
          </Link>
        </div>
      </div>
    </div>
  );
}
