import type { Metadata } from "next";
import Link from "next/link";
import OrderBuilder from "@/components/OrderBuilder";
import DesignShowcase from "@/components/DesignShowcase";
import PhotoGuide from "@/components/PhotoGuide";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INCLUDED_ALWAYS, whatsappOrderLink } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Custom Order",
  description:
    "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).",
};

export default function OrderPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#96555F]">
          Custom Order · DIKOR
        </p>
        <h1 className="mt-2 font-display text-4xl text-[#1C1917] md:text-5xl">Build your keepsake.</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-[#57534E]">
          Choose Dog, Cat, or Gifting. Signed-in customers upload the 4 craft angle photos online (now or right after ordering in their order dashboard), while WhatsApp guests skip login and share photos directly in WhatsApp chat. Delivery across India in {DELIVERY_WINDOW_TEXT}.
        </p>
      </div>

      <DesignShowcase />
      <PhotoGuide />

      <div id="order-builder" className="mt-16 grid scroll-mt-24 items-start gap-10 lg:grid-cols-[1fr_340px]">
        <OrderBuilder />
        <div className="space-y-6 lg:sticky lg:top-24">
          <aside className="rounded-sm border border-[#1C1917]/15 bg-white p-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#7C6510]">Craft &amp; Payment Flow</p>
            <ol className="mt-4 space-y-3 text-sm leading-relaxed text-[#1C1917]/85">
              <li>
                <span className="font-semibold text-[#1C1917]">1. Pick 5&quot; (₹2,600) or 6&quot; (₹3,300) &amp; share 4 craft angles:</span>{" "}
                sign in to upload online (during order or after checkout in your dashboard), or continue as a WhatsApp guest and send photos in chat.
              </li>
              <li>
                <span className="font-semibold text-[#1C1917]">2. {DISPATCH_DAYS} days in studio</span> for sculpting, PLA 3D printing, and hand-painting.
              </li>
              <li>
                <span className="font-semibold text-[#1C1917]">3. Inspect 360° video</span> before packing and clear the 25% balance.
              </li>
              <li>
                <span className="font-semibold text-[#1C1917]">4. Doorstep arrival</span> in {DELIVERY_WINDOW_TEXT} across India in insured cushioned packaging.
              </li>
            </ol>
            <div className="mt-5 border-t border-[#1C1917]/10 pt-4 text-xs text-[#57534E]">
              <p>Free personalised name included. * Display bases are sold separately under Gifting.</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                <a
                  href={whatsappOrderLink("Hi DIKOR! I would like a quote for custom gifting or a Display Base pedestal.")}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-[#96555F] underline underline-offset-2 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                >
                  Quote on WhatsApp
                </a>
                <Link
                  href="/terms-and-conditions"
                  className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-[#1C1917] underline underline-offset-2 hover:text-[#96555F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                >
                  Terms &amp; Conditions
                </Link>
              </div>
            </div>
          </aside>

          <DeliveryEstimator compact />
        </div>
      </div>

      <div className="mx-auto mt-12 max-w-3xl border-t border-[#1C1917]/10 pt-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#7C6510]">Included in every order</p>
        <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-sm text-[#1C1917]/85 sm:grid-cols-2">
          {INCLUDED_ALWAYS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
