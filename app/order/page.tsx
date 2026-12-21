import type { Metadata } from "next";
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
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-[calc(4rem+env(safe-area-inset-top))] sm:px-6 md:px-8 md:pt-24">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Order Yours", url: "https://dikor.in/order" },
        ]}
      />

      <OrderBuilder key={JSON.stringify(searchParams)} />
    </div>
  );
}
