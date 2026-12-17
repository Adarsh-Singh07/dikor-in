import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gallery — Handmade Pet Keepsakes",
  description:
    "Browse finished DIKOR dog and cat miniatures and custom 3D gifts: sculpted in PLA and hand-painted from real customer photos.",
  alternates: { canonical: "/gallery" },
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
