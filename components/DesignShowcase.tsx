"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, whatsappOrderLink } from "@/lib/catalog";

interface DesignShowcaseProps {
  ctaHref?: string;
  ctaLabel?: string;
  embedded?: boolean;
}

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
  { k: "Packaging", v: "Insured cushioned packaging" },
  { k: "Approval", v: "360° video proof before dispatch" },
  { k: "Turnaround", v: `${DISPATCH_DAYS} days dispatch · ${DELIVERY_WINDOW_TEXT} delivery` },
];

export default function DesignShowcase({
  ctaHref,
  ctaLabel = "Configure & upload photos",
  embedded = false,
}: DesignShowcaseProps) {
  const [selected, setSelected] = useState(SHOWCASE_IMAGES[0]);
  const pathname = usePathname();
  const resolvedHref = ctaHref ?? (pathname === "/order" ? "#order-builder" : "/order");

  return (
    <section className={embedded ? "pt-2" : "mt-10 border-t border-charcoal/10 pt-10"}>
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="min-w-0 lg:col-span-7">
          <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={selected.id}
              src={selected.src}
              alt={selected.label}
              width={1200}
              height={900}
              className="h-[320px] w-full bg-[#F3ECE1] object-contain md:h-[420px]"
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
                className={`h-16 w-16 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer overflow-hidden rounded-sm border-2 bg-[#F3ECE1] p-1 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark sm:h-20 sm:w-20 ${
                  selected.id === img.id ? "border-charcoal opacity-100" : "border-charcoal/10 opacity-75 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.src}
                  alt=""
                  width={160}
                  height={160}
                  className="h-full w-full bg-[#F3ECE1] object-contain"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
            <span>{selected.label}</span>
            {selected.hasBaseCaption && (
              <span className="font-medium text-charcoal-soft">* Base sold separately under Gifting</span>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">Dogs · Cats · Gifting</p>
          <h2 className="mt-2 font-display text-4xl text-charcoal">Made from your photos.</h2>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            Sculpted from your 4 angle photos, hand-painted in PLA, and confirmed on 360-degree video before dispatch.
          </p>
          <dl className="mt-6 divide-y divide-charcoal/10 border-y border-charcoal/15">
            {SPECS.map((s) => (
              <div key={s.k} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-[#57534E]">{s.k}</dt>
                <dd className="text-right text-sm font-medium text-charcoal">{s.v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex items-baseline gap-3">
            <span className="font-display text-4xl text-gold-dark">From ₹2,600</span>
            <span className="text-sm text-[#57534E]">free personalised name included</span>
          </div>
          <Link
            href={resolvedHref}
            className="mt-6 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            {ctaLabel}
          </Link>
          <p className="mt-3 text-sm">
            <a
              href={whatsappOrderLink("Hi DIKOR! I would like a quote for custom gifting or a standalone Display Base pedestal.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Chat on WhatsApp
            </a>
            <span className="text-[#57534E]"> for custom gifting &amp; Display Base quotes.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
