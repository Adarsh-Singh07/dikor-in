import type { MetadataRoute } from "next";

const BASE = "https://dikor.in";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: Array<[string, number, MetadataRoute.Sitemap[number]["changeFrequency"]]> = [
    ["/", 1.0, "weekly"],
    ["/order", 0.9, "weekly"],
    ["/keepsakes/dogs", 0.9, "weekly"],
    ["/keepsakes/cats", 0.9, "weekly"],
    ["/keepsakes/gifting", 0.85, "weekly"],
    ["/how-to-order", 0.8, "monthly"],
    ["/size-and-photo-guide", 0.8, "monthly"],
    ["/how-it-works", 0.8, "monthly"],
    ["/gallery", 0.75, "weekly"],
    ["/testimonials", 0.75, "monthly"],
    ["/about", 0.7, "monthly"],
    ["/faq", 0.7, "monthly"],
    ["/contact", 0.6, "yearly"],
    ["/terms-and-conditions", 0.3, "yearly"],
    ["/privacy-policy", 0.3, "yearly"],
    ["/cookie-policy", 0.3, "yearly"],
    ["/return-refund-policy", 0.3, "yearly"],
  ];

  return pages.map(([path, priority, changeFrequency]) => ({
    url: `${BASE}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  }));
}
