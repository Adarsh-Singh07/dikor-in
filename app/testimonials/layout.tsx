import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Testimonials — Verified Pet Parent Stories",
  description:
    "Read verified Instagram reviews from pet parents across India who ordered custom DIKOR 3D printed dog and cat miniatures.",
  alternates: { canonical: "/testimonials" },
};

export default function TestimonialsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
