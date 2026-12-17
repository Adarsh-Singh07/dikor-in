import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd, JsonLd } from "@/components/JsonLd";
import FaqAccordion from "@/components/FaqAccordion";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, FAQS, INCLUDED_ALWAYS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Prices & FAQ",
  description:
    "Answers to common questions about DIKOR custom dog and cat miniatures: ₹2,600 & ₹3,300 pricing, 4 photo angles, 360° video proof, and 11–17 day delivery.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "FAQ", url: "https://dikor.in/faq" },
        ]}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: FAQS.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />

      <SectionHeading
        as="h1"
        eyebrow="DIKOR · Help & Pricing"
        title="Frequently asked questions"
        sub={`Fixed pricing (5-inch ₹2,600 · 6-inch ₹3,300), ${DISPATCH_DAYS}-day studio crafting, 360-degree video proof, and ${DELIVERY_WINDOW_TEXT} pan-India delivery.`}
      />

      <FaqAccordion />

      <section className="mt-12 rounded-sm border border-charcoal/15 bg-white p-6">
        <h2 className="font-display text-2xl text-charcoal">Included with every miniature</h2>
        <ul className="mt-4 space-y-2 text-sm text-charcoal-soft">
          {INCLUDED_ALWAYS.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-dark" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/order"
          className="inline-flex min-h-[44px] items-center rounded-sm bg-charcoal px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
        >
          Order Yours
        </Link>
        <Link
          href="/contact"
          className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal"
        >
          Contact Studio
        </Link>
      </div>
    </div>
  );
}
