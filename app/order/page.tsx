import type { Metadata } from "next";
import OrderBuilder from "@/components/OrderBuilder";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  robots: {index:false,follow:true},
  title: "Order Yours",
  description:
    "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Order Yours · DIKOR", "description": "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).", "url": "https://dikor.in/order", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/order" },
};

export default async function OrderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-[calc(4rem+env(safe-area-inset-top))] sm:px-6 md:px-8 md:pt-24">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Order Yours", url: "https://dikor.in/order" },
        ]}
      />

      <OrderBuilder key={JSON.stringify(await searchParams)} />
    </div>
  );
}
