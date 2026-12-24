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
  title: "Custom Dog Miniatures From Your Photos",
  description:
    "Turn your dog’s photos into a hand-painted miniature. Compare 5-inch and 6-inch sizes,  approve a video before dispatch across India.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Custom Dog Miniatures From Your Photos · DIKOR", "description": "Turn your dog’s photos into a hand-painted miniature. Compare 5-inch and 6-inch sizes,  approve a video before dispatch across India.", "url": "https://dikor.in/keepsakes/dogs", "images": ["/images/hero-dog.webp"]},
  alternates: { canonical: "/keepsakes/dogs" },
};

export default async function KeepsakesPage() {
 const product=(await db.getProducts()).find(p=>p.id==="prod_dogs");
  const sizes=product?.sizes.filter(size=>Number(size.price)>0) ?? [];
  const offers=sizes.map(size=>({
    "@type":"Offer",name:size.label,price:Number(size.price),priceCurrency:"INR",
    availability:"https://schema.org/InStock",url:"https://dikor.in/order?product=prod_dogs"
  }));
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
            "A hand-painted miniature from your photos.",
          ...(offers.length ? {offers} : {}),
          brand: { "@type": "Brand", name: "DIKOR" },
        }}
      />

      <SectionHeading
        as="h1"
        eyebrow="Dogs · Custom Keepsakes"
        title="Custom Dog Miniatures"
        sub={`Sculpted from your photos, PLA 3D printed, and hand-painted in ${DISPATCH_DAYS} studio days. Delivered across India in ${DELIVERY_WINDOW_TEXT}.`}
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
        </div>

        <div className="space-y-6 lg:col-span-6">
          {product && <p className="font-display text-2xl text-gold-dark">{productPrice(product)}</p>}

          <ul className="space-y-1 text-sm">
            {sizes.map(size=><li key={size.id}>{size.label} · ₹{Number(size.price).toLocaleString("en-IN")}</li>)}
          </ul>
          <p className="text-sm leading-relaxed">Show us the markings on both sides of your dog. A close-up of the collar and a photo of the full tail help us match the details.</p>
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
