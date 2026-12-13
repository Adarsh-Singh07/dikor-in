import type { Metadata } from "next";
import Link from "next/link";
import OrderBuilder from "@/components/OrderBuilder";

export const metadata: Metadata = {
  title: "Order Yours",
  description:
    "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).",
};

export default function OrderPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 pt-24 sm:px-6 md:px-8 md:pt-28">
      <header className="mb-6 flex flex-col gap-4 border-b border-[#1C1917]/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#934F5B]">
            DIKOR Studio · Custom Keepsakes
          </p>
          <h1 className="mt-1 font-display text-3xl text-[#1C1917] sm:text-4xl">
            Order Yours
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
            Pick your keepsake or custom gift, configure size and personalisation, share 4 angles or continue on WhatsApp, and check out.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#1C1917]/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-[#1C1917] transition hover:border-[#1C1917] hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2"
          >
            Home
          </Link>
          <Link
            href="/how-to-order?from=order"
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#9E7B34]/45 bg-[#FAF7F2] px-4 py-2 text-xs font-semibold text-[#1C1917] transition hover:border-[#1C1917] hover:bg-[#F3ECE1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2"
          >
            Need help choosing size or photos? View How to Order
          </Link>
        </div>
      </header>

      <OrderBuilder />

      <div className="mt-8 flex flex-col items-start justify-between gap-3 rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2] px-5 py-4 text-xs text-[#57534E] sm:flex-row sm:items-center">
        <p>
          Every miniature is PLA 3D printed, hand-painted in Jalandhar, and shared on 360-degree video before dispatch.
        </p>
        <div className="flex shrink-0 flex-wrap items-center gap-4">
          <Link
            href="/how-to-order?from=order"
            className="inline-flex min-h-[44px] items-center font-semibold text-[#934F5B] underline underline-offset-4 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            How to Order
          </Link>
          <Link
            href="/terms-and-conditions"
            className="inline-flex min-h-[44px] items-center font-semibold text-[#1C1917] underline underline-offset-4 hover:text-[#934F5B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            Terms &amp; Conditions
          </Link>
        </div>
      </div>
    </div>
  );
}
