import type { Metadata } from "next";
import Link from "next/link";
import OrderBuilder from "@/components/OrderBuilder";
import { BreadcrumbJsonLd, JsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Order Yours",
  description:
    "Order your custom PLA 3D printed and hand-painted dog miniature, cat miniature, or bespoke gift from DIKOR (A Brand of Qanimo).",
  alternates: { canonical: "/order" },
};

const ORDER_PRODUCTS_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      item: {
        "@type": "Product",
        name: "Custom Dog Miniature (PLA 3D Printed & Hand-Painted)",
        image: ["https://dikor.in/images/hero-dog.webp"],
        description:
          "Hand-painted custom dog miniature sculpted from 4 photos in 5-inch (₹2,600) or 6-inch (₹3,300), free personalised name included.",
        brand: { "@type": "Brand", name: "DIKOR" },
        offers: {
          "@type": "AggregateOffer",
          lowPrice: "2600",
          highPrice: "3300",
          priceCurrency: "INR",
          offerCount: "2",
          availability: "https://schema.org/InStock",
          url: "https://dikor.in/keepsakes/dogs",
        },
      },
    },
    {
      "@type": "ListItem",
      position: 2,
      item: {
        "@type": "Product",
        name: "Custom Cat Miniature (PLA 3D Printed & Hand-Painted)",
        image: ["https://dikor.in/images/cat-figurine-card.jpg"],
        description:
          "Hand-painted custom cat miniature sculpted from 4 photos in 5-inch (₹2,600) or 6-inch (₹3,300), free personalised name included.",
        brand: { "@type": "Brand", name: "DIKOR" },
        offers: {
          "@type": "AggregateOffer",
          lowPrice: "2600",
          highPrice: "3300",
          priceCurrency: "INR",
          offerCount: "2",
          availability: "https://schema.org/InStock",
          url: "https://dikor.in/keepsakes/cats",
        },
      },
    },
  ],
};

export default function OrderPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-20 sm:px-6 md:px-8 md:pt-24">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Order Yours", url: "https://dikor.in/order" },
        ]}
      />
      <JsonLd data={ORDER_PRODUCTS_JSON_LD} />
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-[#1C1917] sm:text-3xl">Order Yours</h1>
        <Link
          href="/how-to-order?from=order"
          className="inline-flex min-h-[44px] items-center rounded-md px-2 text-xs font-medium text-[#57534E] underline underline-offset-4 transition-colors hover:text-[#1C1917]"
        >
          Size &amp; photo guide
        </Link>
      </header>

      <OrderBuilder />
    </div>
  );
}
