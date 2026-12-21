import type { Metadata } from "next";
import Link from "next/link";
import OrderBuilder from "@/components/OrderBuilder";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Order Yours",
  description:
    "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).",
  alternates: { canonical: "/order" },
};

export default function OrderPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-20 sm:px-6 md:px-8 md:pt-24">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Order Yours", url: "https://dikor.in/order" },
        ]}
      />

      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-[#1C1917] sm:text-3xl">Order Yours</h1>
        <Link
          href="/size-and-photo-guide?from=order"
          className="inline-flex min-h-[44px] items-center rounded-md px-2 text-xs font-medium text-[#57534E] underline underline-offset-4 transition-colors hover:text-[#1C1917]"
        >
          Size &amp; photo guide
        </Link>
      </header>

      <OrderBuilder key={JSON.stringify(searchParams)} />
    </div>
  );
}
