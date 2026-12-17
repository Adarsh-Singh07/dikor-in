import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd, JsonLd } from "@/components/JsonLd";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Custom Dog Miniatures",
  description:
    "Order a custom PLA 3D printed and hand-painted dog miniature from 4 photos. 5-inch ₹2,600 & 6-inch ₹3,300 with free personalised name and pan-India delivery.",
  alternates: { canonical: "/keepsakes/dogs" },
};

export default function DogKeepsakesPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Custom Dog Miniatures", url: "https://dikor.in/keepsakes/dogs" },
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: "Custom Dog Miniature (PLA 3D Printed & Hand-Painted)",
          image: ["https://dikor.in/images/hero-dog.webp", "https://dikor.in/images/pets-group.webp"],
          description:
            "Hand-painted custom dog miniature sculpted from 4 photos in 5-inch (₹2,600) or 6-inch (₹3,300), free personalised name included.",
          brand: { "@type": "Brand", name: "DIKOR" },
          offers: {
            "@type": "AggregateOffer",
            lowPrice: "2600",
            highPrice: "3300",
            priceCurrency: "INR",
            offerCount: "2",
            availability: "https://schema.org/InStock",
            url: "https://dikor.in/order?product=prod_dogs",
          },
        }}
      />

      <SectionHeading
        as="h1"
        eyebrow="Dogs · Custom Keepsakes"
        title="Custom Dog Miniatures"
        sub={`Sculpted from 4 photos, PLA 3D printed, and hand-painted in ${DISPATCH_DAYS} studio days. Delivered across India in ${DELIVERY_WINDOW_TEXT}.`}
      />

      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-4 lg:col-span-6">
          <div className="relative aspect-[4/3] w-full">
            <Image
              src="/images/hero-dog.webp"
              alt="Custom hand-painted dog miniature by DIKOR"
              fill
              priority
              sizes="(max-width: 1024px) 92vw, 45vw"
              className="object-contain"
            />
          </div>
          <p className="mt-2 text-[11px] text-charcoal-soft">* Display base sold separately under Gifting</p>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-sm border border-charcoal/15 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-rosegold-dark">5-inch Keepsake</p>
              <p className="mt-1 font-display text-3xl text-gold-dark">₹2,600</p>
              <p className="mt-2 text-sm text-charcoal-soft">Compact desk &amp; shelf scale with free personalised name.</p>
            </div>
            <div className="rounded-sm border border-charcoal/15 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-rosegold-dark">6-inch Collector</p>
              <p className="mt-1 font-display text-3xl text-gold-dark">₹3,300</p>
              <p className="mt-2 text-sm text-charcoal-soft">20% taller sculpture for finer fur &amp; facial detail.</p>
            </div>
          </div>

          <ul className="space-y-2 text-sm text-charcoal-soft">
            {INCLUDED_ALWAYS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/order?product=prod_dogs"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-charcoal px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
            >
              Order Dog Miniature
            </Link>
            <Link
              href="/how-to-order"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal"
            >
              4-Photo Guide
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
