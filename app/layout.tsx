import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Fraunces, Inter, Inter_Tight } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LenisProvider from "@/components/LenisProvider";
import SWRegister from "@/components/SWRegister";
import DikorChatbot from "@/components/DikorChatbot";
import { AuthProvider } from "@/lib/client";
import "./globals.css";

/* Fraunces: the editorial display serif for subheads and quotes.
   Upright-only weights 400-700: Next 14 crashes on the Fraunces italic axis. */
const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const body = Inter({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

/* Heavy grotesque for the monumental hero wordmark (premium-editorial-design step 1). */
const grotesk = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-grotesk",
  weight: ["600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "DIKOR · Custom 3D Pet Miniatures & Gifting | A Brand of Qanimo", template: "%s · DIKOR" },
  description:
    "DIKOR (A Brand of Qanimo) crafts custom PLA 3D printed and hand-painted dog and cat miniatures (5-inch ₹2,600 & 6-inch ₹3,300) with free personalised name included. Video approved before dispatch, delivered across India in 11-17 days.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "DIKOR" },
  other: { "mobile-web-app-capable": "yes" },
  icons: { icon: "/icon", apple: "/apple-icon" },
  openGraph: {
    title: "DIKOR · Custom 3D Pet Miniatures & Gifting",
    description: "Turn 4 clear photos into a PLA 3D printed, hand-painted dog or cat miniature or custom gift. Jalandhar studio · 11-17 days delivery.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#FAF5EC",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${grotesk.variable}`}>
      <head>
        <link rel="preconnect" href="https://checkout.razorpay.com" />
        <link rel="preconnect" href="https://api.razorpay.com" />
        <link rel="dns-prefetch" href="https://checkout.razorpay.com" />
      </head>
      <body className="min-h-screen font-body bg-cream text-charcoal antialiased">
        <AuthProvider>
          <LenisProvider>
            <Navbar />
            <main className="min-h-screen">{children}</main>
            <Footer />
          </LenisProvider>
          <DikorChatbot />
        </AuthProvider>
        <SWRegister />
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
