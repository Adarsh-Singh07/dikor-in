import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Gallery — Handmade Pet Keepsakes",
  description:
    "Browse finished DIKOR dog and cat miniatures and custom 3D gifts: sculpted in PLA and hand-painted from real customer photos.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Gallery — Handmade Pet Keepsakes · DIKOR", "description": "Browse finished DIKOR dog and cat miniatures and custom 3D gifts: sculpted in PLA and hand-painted from real customer photos.", "url": "https://dikor.in/gallery", "images": ["/images/process-painting.webp"]},
  alternates: { canonical: "/gallery" },
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
