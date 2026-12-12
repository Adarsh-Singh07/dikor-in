"use client";

import OrderBuilder from "@/components/OrderBuilder";
import DesignShowcase from "@/components/DesignShowcase";
import PhotoGuide from "@/components/PhotoGuide";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS, whatsappOrderLink } from "@/lib/catalog";

export default function OrderPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
          Custom Order · DIKOR
        </p>
        <h1 className="mt-2 font-display text-4xl text-charcoal md:text-5xl">Build your keepsake.</h1>
        <p className="mt-3 max-w-xl text-charcoal-muted">
          Choose Dog, Cat, or Gifting, upload the 4 required angle photos, and estimate doorstep arrival by PIN code ({DELIVERY_WINDOW_TEXT} pan-India).
        </p>
      </div>

      <DesignShowcase />
      <PhotoGuide />

      <div id="order-builder" className="mt-16 grid scroll-mt-24 items-start gap-10 lg:grid-cols-[1fr_340px]">
        <OrderBuilder />
        <div className="space-y-6 lg:sticky lg:top-24">
          <aside className="border border-charcoal/15 bg-white p-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Craft &amp; Payment Flow</p>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal-soft">
              <li>
                <span className="font-semibold text-charcoal">1. Upload 4 craft angles</span> and pick 5&quot; (₹2,600) or 6&quot; (₹3,300).
              </li>
              <li>
                <span className="font-semibold text-charcoal">2. {DISPATCH_DAYS} days in studio</span> for sculpting, PLA 3D printing, and hand-painting.
              </li>
              <li>
                <span className="font-semibold text-charcoal">3. Inspect 360° video</span> before packing.
              </li>
              <li>
                <span className="font-semibold text-charcoal">4. Doorstep arrival</span> in {DELIVERY_WINDOW_TEXT} across India in insured cushioned packaging.
              </li>
            </ol>
            <div className="mt-5 border-t border-charcoal/10 pt-4 text-xs text-charcoal-muted">
              <p>Free personalised name included. * Base sold separately under Gifting.</p>
              <a
                href={whatsappOrderLink("Hi DIKOR! I would like a quote for custom gifting or a Display Base pedestal.")}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline"
              >
                Quote on WhatsApp
              </a>
            </div>
          </aside>

          <DeliveryEstimator compact />
        </div>
      </div>

      <div className="mx-auto mt-12 max-w-3xl border-t border-charcoal/10 pt-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-dark">Included in every order</p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm text-charcoal-soft sm:grid-cols-2">
          {INCLUDED_ALWAYS.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
    </div>
  );
}
