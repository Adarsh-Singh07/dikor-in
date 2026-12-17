import type { Metadata } from "next";
import Link from "next/link";
import CraftFlowDiagram from "@/components/CraftFlowDiagram";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS, whatsappOrderLink } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Craft Process",
  description:
    "Explore DIKOR's 5-stage studio workflow from 4 photo angles and 8-day PLA sculpting and hand-painting to 360-degree video proof and 11-17 day insured delivery.",
  alternates: { canonical: "/how-it-works" },
};

const SCALES = [
  {
    inches: '5"',
    heightPct: "h-28",
    label: "5-inch Keepsake",
    price: "₹2,600",
    fit: "Compact desk and shelf presence, PLA 3D printed and hand-painted with free personalised name included.",
  },
  {
    inches: '6"',
    heightPct: "h-36",
    label: "6-inch Collector Scale",
    price: "₹3,300",
    fit: "20% taller PLA sculpture allowing sharper fur, collar, and facial expression detail with free personalised name.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Craft Process", url: "https://dikor.in/how-it-works" },
        ]}
      />
      <div className="mb-10 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
            Craft Process · DIKOR
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-charcoal sm:text-4xl md:text-5xl">
            From phone photo to doorstep.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
            {DISPATCH_DAYS} days sculpting, PLA 3D printing &amp; hand-painting before dispatch. Confirmed on 360-degree video and delivered across India in {DELIVERY_WINDOW_TEXT}.
          </p>
          <div className="mt-5 h-px w-20 bg-gold" />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/how-to-order"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-charcoal/20 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            How to Order Guide
          </Link>
          <Link
            href="/order"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-6 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            Order Yours
          </Link>
        </div>
      </div>

      {/* Interactive 5-stage animated craft pipeline */}
      <CraftFlowDiagram />

      {/* Visual 5" vs 6" Size Comparison + Real Studio Photo */}
      <section className="mt-16 grid items-center gap-10 border-t border-charcoal/15 pt-14 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-3 sm:p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/pets-group.webp"
              alt="Finished DIKOR PLA pet miniatures on display"
              width={1920}
              height={1280}
              className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
              loading="lazy"
            />
          </div>
          <p className="mt-2 text-xs text-[#57534E]">
            * Display base sold separately under Gifting. Ships in insured cushioned packaging.
          </p>
        </div>
        <div className="lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rosegold-dark">
            Two fixed pet sizes
          </p>
          <h2 className="mt-2 font-display text-3xl text-charcoal md:text-4xl">
            Compare 5-inch vs 6-inch scale
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {SCALES.map((s) => (
              <div key={s.inches} className="rounded-sm border border-charcoal/15 bg-white p-5">
                <div className="flex h-40 items-end justify-center border-b border-charcoal/10 pb-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex w-16 ${s.heightPct} items-center justify-center rounded-sm border-2 border-charcoal bg-[#F3ECE1] font-display text-2xl text-charcoal`}
                    >
                      {s.inches}
                    </div>
                    <div className="mt-1 h-2 w-24 bg-charcoal" />
                  </div>
                </div>
                <p className="mt-4 font-display text-2xl text-gold-dark">{s.price}</p>
                <p className="mt-1 text-sm font-bold text-charcoal">{s.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{s.fit}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-[#57534E]">
            Want a standalone Display Base pedestal?{" "}
            <a
              href={whatsappOrderLink("Hi DIKOR! I would like a quote for a standalone Display Base pedestal.")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-rosegold-dark underline underline-offset-4 hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Request quote under Gifting on WhatsApp
            </a>
          </p>
        </div>
      </section>

      {/* Interactive Delivery Estimator */}
      <section className="mt-16 border-t border-charcoal/15 pt-14">
        <DeliveryEstimator />
      </section>

      {/* Included checklist */}
      <div className="mx-auto mt-14 max-w-3xl border-t border-charcoal/15 pt-8">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
          Included in every order
        </h2>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm text-charcoal-soft sm:grid-cols-2">
          {INCLUDED_ALWAYS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-center gap-3 text-center">
        <Link
          href="/how-to-order"
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-charcoal/20 bg-white px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
        >
          Read How to Order Guide
        </Link>
        <Link
          href="/order"
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-charcoal px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
        >
          Start Your Order
        </Link>
      </div>
    </div>
  );
}
