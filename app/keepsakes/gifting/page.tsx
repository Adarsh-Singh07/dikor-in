import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { whatsappOrderLink } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Custom Gifting",
  description:
    "Personalised 3D name signs, keepsake trays, and bespoke sculptural gifts by DIKOR.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Custom Gifting · DIKOR", "description": "Personalised 3D name signs, keepsake trays, and bespoke sculptural gifts by DIKOR.", "url": "https://dikor.in/keepsakes/gifting", "images": ["/images/decor.webp"]},
  alternates: { canonical: "/keepsakes/gifting" },
};

export default function GiftingKeepsakesPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Custom Gifting", url: "https://dikor.in/keepsakes/gifting" },
        ]}
      />

      <SectionHeading
        as="h1"
        eyebrow="Gifting"
        title="Custom Gifting"
        sub="Personalised 3D name signs, and custom sculptural gifts quoted directly on WhatsApp."
      />

      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-4 lg:col-span-6">
          <div className="relative aspect-[4/3] w-full">
            <Image
              src="/images/decor.webp"
              alt="DIKOR custom sculptural gifts"
              fill
              priority
              sizes="(max-width: 1024px) 92vw, 45vw"
              className="object-contain"
            />
          </div>
        </div>

        <div className="space-y-5 text-base leading-relaxed text-charcoal-soft lg:col-span-6">
          <p>
            Looking for a personalised sign, a family sculpture or a one-of-a-kind gift?
          </p>
          <p>
            Because every gifting piece varies in size, finish, and text, pricing is confirmed directly with our studio
            artists on WhatsApp before crafting begins.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href={whatsappOrderLink("Hi DIKOR! I would like a quote for a custom gift.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-charcoal px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
            >
              Quote on WhatsApp
            </a>
            <Link
              href="/order?product=prod_gifting"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal"
            >
              Open Order Builder
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
