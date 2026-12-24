import {headers} from "next/headers";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import DikorChatbot from "@/components/DikorChatbot";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LenisProvider from "@/components/LenisProvider";
import SWRegister from "@/components/SWRegister";
import { JsonLd } from "@/components/JsonLd";
import { AuthProvider } from "@/lib/client";
import "./globals.css";

const display = localFont({
  src: "../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2",
  variable: "--font-display",
  weight: "100 900",
  display: "swap",
});

const body = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  variable: "--font-body",
  weight: "100 900",
  display: "swap",
});

const grotesk = localFont({
  src: "../node_modules/@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2",
  variable: "--font-grotesk",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dikor.in"),
  title: { default: "DIKOR · Custom 3D Pet Miniatures & Gifting | A Brand of Qanimo", template: "%s · DIKOR" },
  description:
    "Handmade sculpted pet keepsakes from your photos. Custom dog & cat miniatures by DIKOR, Jalandhar. Delivered across India in 11–17 days.",
  alternates: { canonical: "/" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "DIKOR" },
  other: { "mobile-web-app-capable": "yes" },
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
  openGraph: {
    title: "DIKOR · Custom 3D Pet Miniatures & Gifting",
    description:
      "Turn 4 clear photos into a PLA 3D printed, hand-painted dog or cat miniature or custom gift. Jalandhar studio · 11-17 days delivery.",
    type: "website",
    url: "https://dikor.in/",
    siteName: "DIKOR",
    locale: "en_IN",
    images: [
      {
        url: "/og/dikor-og.png",
        width: 1200,
        height: 630,
        alt: "DIKOR handmade sculpted pet keepsakes",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DIKOR · Custom 3D Pet Miniatures & Gifting",
    description:
      "Custom dog & cat miniatures from your photos. Pan-India delivery in 11–17 days.",
    images: ["/og/dikor-og.png"],
  },
};

const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": ["Organization", "LocalBusiness"],
  "@id": "https://dikor.in/#organization",
  name: "DIKOR",
  legalName: "DIKOR · A Brand of Qanimo",
  url: "https://dikor.in/",
  logo: "https://dikor.in/brand/dikor-mark.png",
  image: "https://dikor.in/og/dikor-og.png",
  description:
    "Handmade sculpted pet keepsakes — custom PLA 3D printed and hand-painted dog and cat miniatures made from your photos.",
  telephone: "+91-98780-70123",
  email: "orders@dikor.in",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Jalandhar",
    addressRegion: "Punjab",
    postalCode: "144001",
    addressCountry: "IN",
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "10:00",
      closes: "19:30",
    },
  ],
  sameAs: ["https://www.instagram.com/dikor_in/"],
  contactPoint: [
    {
      "@type": "ContactPoint",
      telephone: "+91-98780-70123",
      email: "orders@dikor.in",
      contactType: "customer support",
      areaServed: "IN",
      availableLanguage: ["en", "hi"],
    },
    {
      "@type": "ContactPoint",
      telephone: "+91-98780-70123",
      email: "orders@dikor.in",
      contactType: "customer support",
      areaServed: "IN",
      availableLanguage: ["en", "hi"],
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#2A2320",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce=(await headers()).get("x-nonce")||undefined;
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} ${grotesk.variable}`}>
      <body className="min-h-screen font-body bg-cream text-charcoal antialiased">
        <JsonLd data={ORGANIZATION_JSON_LD} />
        <AuthProvider>
          <LenisProvider>
            <Navbar />
            <main className="min-h-screen">{children}</main>
            <Footer />
          </LenisProvider>
          <DikorChatbot />
        </AuthProvider>
        <SWRegister />
        <Script nonce={nonce}
          src="https://www.googletagmanager.com/gtag/js?id=G-1NWXN6SHLX"
          strategy="afterInteractive"
        />
        <Script nonce={nonce} id="ga4-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-1NWXN6SHLX');`}
        </Script>
      </body>
    </html>
  );
}
