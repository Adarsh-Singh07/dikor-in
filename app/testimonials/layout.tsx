import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer reviews",
  description:
    "Read Google and Instagram reviews of DIKOR pet miniatures and personalised gifts.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Customer reviews · DIKOR", "description": "Read Google and Instagram reviews of DIKOR pet miniatures and personalised gifts.", "url": "https://dikor.in/testimonials", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/testimonials" },
};

export default function TestimonialsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
