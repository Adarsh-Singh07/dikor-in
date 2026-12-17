import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How to Order — 4 Photos, 8 Days",
  description:
    "Step-by-step guide to ordering your custom DIKOR pet miniature: 5-inch vs 6-inch sizing, 4 photo angles, 360-degree video proof, and 11–17 day delivery.",
  alternates: { canonical: "/how-to-order" },
};

export default function HowToOrderLayout({ children }: { children: React.ReactNode }) {
  return children;
}
