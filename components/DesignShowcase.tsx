"use client";

import { useState } from "react";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, whatsappOrderLink } from "@/lib/catalog";

const SHOWCASE_IMAGES = [
  {
    id: "hero-dog",
    src: "/images/hero-dog.webp",
    label: "Dog Miniature · PLA 3D Print & Hand-Painted",
    hasBaseCaption: true,
  },
  {
    id: "cat-fig",
    src: "/images/cat-figurine-card.jpg",
    label: "Cat Miniature · Simba Ginger Tabby",
    hasBaseCaption: true,
  },
  {
    id: "pets-group",
    src: "/images/pets-group.webp",
    label: "Studio Pet Pair · Finished Hand-Painted PLA",
    hasBaseCaption: true,
  },
  {
    id: "gifting",
    src: "/images/decor.webp",
    label: "Custom Gifting & Display Base Pedestals",
    hasBaseCaption: false,
  },
];

const SPECS = [
  { k: '5-inch (Dog / Cat)', v: "₹2,600 (free name & shipping included)" },
  { k: '6-inch (Dog / Cat)', v: "₹3,300 (free name & shipping included)" },
  { k: "Material & finish", v: "PLA 3D print + hand-painted acrylic" },
  { k: "Display base", v: "Sold separately under Gifting" },
  { k: "Packaging", v: "Insured cushioned pack (no wooden box)" },
  { k: "Approval", v: "360° video proof before dispatch" },
  { k: "Turnaround", v: `${DISPATCH_DAYS} days dispatch · ${DELIVERY_WINDOW_TEXT} delivery` },
];

export default function DesignShowcase() {
  const [selected, setSelected] = useState(SHOWCASE_IMAGES[0]);

  return (
    <section className="mt-10 border-t border-charcoal/10 pt-10">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="min-w-0 lg:col-span-7">
          <div className="overflow-hidden bg-cream-dark">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={selected.id}
              src={selected.src}
              alt={selected.label}
              className="h-[320px] w-full object-contain md:h-[420px]"
            />
          </div>
          <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
            {SHOWCASE_IMAGES.map((img) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setSelected(img)}
                aria-label={`Show ${img.label}`}
                aria-pressed={selected.id === img.id}
                className={`h-16 w-16 shrink-0 overflow-hidden border-2 bg-cream-dark transition sm:h-20 sm:w-20 ${
                  selected.id === img.id ? "border-charcoal" : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.src} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-muted">
            <span>{selected.label}</span>
            {selected.hasBaseCaption && (
              <span className="font-medium text-charcoal-soft">* Base sold separately under Gifting</span>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">Dogs · Cats · Gifting</p>
          <h2 className="mt-2 font-display text-4xl text-charcoal">Made from your photos.</h2>
          <p className="mt-3 text-sm leading-relaxed text-charcoal-muted">
            75% advance starts sculpting. Clear the 25% balance only after you approve the 360-degree video.
          </p>
          <dl className="mt-6 divide-y divide-charcoal/10 border-y border-charcoal/15">
            {SPECS.map((s) => (
              <div key={s.k} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal-muted">{s.k}</dt>
                <dd className="text-right text-sm font-medium text-charcoal">{s.v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-display text-4xl text-gold-dark">From ₹2,600</span>
            <span className="text-sm text-charcoal-muted">free personalised name included</span>
          </div>
          <a
            href="#order-builder"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-7 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black"
          >
            Configure &amp; upload photos
          </a>
          <p className="mt-4 text-sm">
            <a
              href={whatsappOrderLink("Hi DIKOR! I would like a quote for custom gifting or a standalone Display Base pedestal.")}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-rosegold-dark underline"
            >
              Chat on WhatsApp
            </a>
            <span className="text-charcoal-muted"> for custom gifting &amp; Display Base quotes.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
