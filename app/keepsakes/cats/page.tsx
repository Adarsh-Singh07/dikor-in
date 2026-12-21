import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd, JsonLd } from "@/components/JsonLd";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS } from "@/lib/catalog";
import {db} from "@/lib/store";
import {productPrice} from "@/lib/catalog";
export const dynamic="force-dynamic";
export const metadata: Metadata = {
  title: "Custom Cat Miniatures",
  description:
    "Custom hand-painted pet miniatures from your photos. Delivered across India.",
  alternates: { canonical: "/keepsakes/cats" },
};

export default async function KeepsakesPage() {
 const product=(await db.getProducts()).find(p=>p.id==="prod_cats");
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Custom Cat Miniatures", url: "https://dikor.in/keepsakes/cats" },
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: "Custom Cat Miniature (PLA 3D Printed & Hand-Painted)",
          image: ["https://dikor.in/images/cat-figurine-card.jpg", "https://dikor.in/images/cat-figurine.jpg"],
          description:
            "A hand-painted miniature from your photos.",
          brand: { "@type": "Brand", name: "DIKOR" },
        }}
      />

      <SectionHeading
        as="h1"
        eyebrow="Cats · Custom Keepsakes"
        title="Custom Cat Miniatures"
        sub={`Every coat stripe, ear tilt, and whisker detail crafted in ${DISPATCH_DAYS} studio days and delivered across India in ${DELIVERY_WINDOW_TEXT}.`}
      />

      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-4 lg:col-span-6">
          <div className="relative aspect-[4/3] w-full">
            <Image
              src="/images/cat-figurine-card.jpg"
              alt="Custom hand-painted cat miniature by DIKOR"
              fill
              priority
              sizes="(max-width: 1024px) 92vw, 45vw"
              className="object-contain"
            />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          {product && <p className="font-display text-2xl text-gold-dark">{productPrice(product)}</p>}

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
              href="/order?product=prod_cats"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-charcoal px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
            >
              Order Cat Miniature
            </Link>
            <Link
              href="/size-and-photo-guide#photo-guide"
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
