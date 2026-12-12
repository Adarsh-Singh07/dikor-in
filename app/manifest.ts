import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DIKOR · Custom 3D Miniatures & Gifting",
    short_name: "DIKOR",
    description:
      "Hand-painted dog and cat PLA 3D miniatures (₹2,600 / ₹3,300) and custom gifting with 11-17 days pan-India delivery.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF5EC",
    theme_color: "#2A2320",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png", purpose: "any" },
    ],
  };
}
