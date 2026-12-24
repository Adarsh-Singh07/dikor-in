import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How to Order and Photo Guide",
  description:
    "Step-by-step guide to ordering your custom DIKOR pet miniature: 5-inch vs 6-inch sizing, 4 photo angles, WhatsApp approval, and 11–17 day delivery.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "How to Order and Photo Guide · DIKOR", "description": "Step-by-step guide to ordering your custom DIKOR pet miniature: 5-inch vs 6-inch sizing, 4 photo angles, WhatsApp approval, and 11–17 day delivery.", "url": "https://dikor.in/how-to-order", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/how-to-order" },
};

export default function HowToOrderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
