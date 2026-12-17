import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/dashboard",
          "/dashboard/",
          "/profile",
          "/invoice",
          "/invoice/",
          "/order/payment-gateway",
          "/auth",
          "/auth/callback",
          "/api/",
        ],
      },
    ],
    sitemap: "https://dikor.in/sitemap.xml",
    host: "https://dikor.in",
  };
}
