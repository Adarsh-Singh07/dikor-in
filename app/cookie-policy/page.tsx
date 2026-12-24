import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "Cookie and browser storage policy for DIKOR (A Brand of Qanimo): essential authentication cookies, order draft continuity, and Razorpay checkout.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Cookie Policy · DIKOR", "description": "Cookie and browser storage policy for DIKOR (A Brand of Qanimo): essential authentication cookies, order draft continuity, and Razorpay checkout.", "url": "https://dikor.in/cookie-policy", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/cookie-policy" },
};

const SECTIONS = [
  {
    title: "1. Overview",
    body: [
      "DIKOR (A Brand of Qanimo) keeps browser tracking minimal. We do not use invasive advertising pixels or sell browsing behaviour. We use only strictly necessary session cookies, local browser storage for saving your unfinished custom order, and essential checkout scripts when you choose to pay via Razorpay.",
    ],
  },
  {
    title: "2. Strictly Necessary Cookies",
    body: [
      "dikor_session keeps you signed in to view orders, upload photos and download invoices. It is an HttpOnly, SameSite=Lax cookie.",
      "Supabase OAuth State Storage: Temporary short-lived cookies/storage used exclusively during Google OAuth redirection to prevent CSRF attacks and verify your Google account.",
    ],
  },
  {
    title: "3. Local Draft Storage (localStorage & IndexedDB)",
    body: [
      "We save your cart, order details and photo references in this browser so you can resume after signing in.",
      "Your draft clears when you place the order. Clear it earlier with Start over.",
    ],
  },
  {
    title: "4. Third-Party Checkout Cookies (Razorpay)",
    body: [
      "When you reach Step 5 or open an order payment screen, DIKOR loads Razorpay Standard Checkout (checkout.razorpay.com and api.razorpay.com). Razorpay may set essential security and fraud-detection cookies required by banking networks to process UPI, card, and netbanking transactions.",
    ],
  },
  {
    title: "5. Managing Cookies & Draft Data",
    body: [
      "You can clear cookies or site storage at any time via your browser settings, or click 'Start fresh' inside the Order Builder to wipe saved draft data immediately. Disabling strictly necessary cookies will prevent signing in or completing Razorpay payments online, though you may still inquire via WhatsApp.",
    ],
  },
];

export default function CookiePolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-32 md:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Cookie Policy", url: "https://dikor.in/cookie-policy" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow="DIKOR · A Brand of Qanimo"
        title="Cookie Policy"
        sub="Transparent overview of essential session cookies, order draft storage, and Razorpay payment scripts used on dikor.in."
      />

      <div className="space-y-8 border-t border-charcoal/15 pt-8">
        {SECTIONS.map((sec) => (
          <section key={sec.title} className="border-b border-charcoal/10 pb-6 last:border-b-0">
            <h2 className="font-display text-2xl text-charcoal">{sec.title}</h2>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-charcoal-soft">
              {sec.body.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-charcoal/15 pt-6 text-xs text-charcoal-muted">
        <span>dikor.in · A Brand of Qanimo</span>
        <div className="flex flex-wrap gap-4">
          <Link href="/terms-and-conditions" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Terms &amp; Conditions
          </Link>
          <Link href="/privacy-policy" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Privacy Policy
          </Link>
          <Link href="/return-refund-policy" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Return &amp; Refund Policy
          </Link>
          <Link href="/contact" className="inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline">
            Contact Studio
          </Link>
        </div>
      </div>
    </div>
  );
}
