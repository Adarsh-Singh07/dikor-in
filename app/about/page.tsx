import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { BRAND_ATTRIBUTION, DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "About our studio",
  description:
    "Meet DIKOR (A Brand of Qanimo) in Jalandhar, Punjab — our PLA 3D printing and hand-painting studio crafting custom pet miniatures delivered across India.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "About our studio · DIKOR", "description": "Meet DIKOR (A Brand of Qanimo) in Jalandhar, Punjab — our PLA 3D printing and hand-painting studio crafting custom pet miniatures delivered across India.", "url": "https://dikor.in/about", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "About", url: "https://dikor.in/about" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow={`DIKOR · ${BRAND_ATTRIBUTION}`}
        title="Crafted in Jalandhar, kept for life."
        sub="Hand-painted miniatures made from your photos in Jalandhar."
      />

      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 text-base leading-relaxed text-charcoal-soft lg:col-span-6">
          <p>
            <strong className="text-charcoal">DIKOR</strong> ({BRAND_ATTRIBUTION}) is a Jalandhar-based sculpting and
            hand-painting studio focused on custom dog and cat miniatures and bespoke 3D gifts.
          </p>
          <p>
            Send clear photos from the front, sides and back. Our digital
            sculptors model your pet&apos;s posture, ear tilt, and coat contours, print the figurine in durable PLA, and
            hand-paint every marking in our studio over {DISPATCH_DAYS} days.
          </p>
          <p>
            We’ll send a video on WhatsApp before shipping. Check the
            likeness and reply there for free tweaks. Delivery across India takes{" "}
            {DELIVERY_WINDOW_TEXT}.
          </p>

          <ul className="space-y-2 border-t border-charcoal/15 pt-5 text-sm">
            {INCLUDED_ALWAYS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/order"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-charcoal px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
            >
              Order Yours
            </Link>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal"
            >
              See craft process
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
          <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/artisan-painting.jpg"
                alt="DIKOR studio artist hand-painting a custom pet miniature"
                fill
                sizes="(max-width: 1024px) 90vw, 25vw"
                className="object-contain"
              />
            </div>
          </div>
          <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3">
            <div className="relative aspect-[4/3] w-full">
              <Image
                src="/images/pets-group.webp"
                alt="Completed DIKOR dog miniatures ready for 360-degree video proof"
                fill
                sizes="(max-width: 1024px) 90vw, 25vw"
                className="object-contain"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
