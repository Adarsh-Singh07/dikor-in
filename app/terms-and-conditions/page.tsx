import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, DISPLAY_BASE_POLICY } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and Conditions for DIKOR: custom 3D printed PLA pet miniatures, checkout payment terms, photo guidelines, and 48-hour damage replacement.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Terms & Conditions · DIKOR", "description": "Terms and Conditions for DIKOR: custom 3D printed PLA pet miniatures, checkout payment terms, photo guidelines, and 48-hour damage replacement.", "url": "https://dikor.in/terms-and-conditions", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/terms-and-conditions" },
};

const SECTIONS: { title: string; body: ReactNode[] }[] = [
  {
    title: "1. Operator & Scope",
    body: [
      "Welcome to dikor.in, operated by DIKOR (A Brand of Qanimo), a handcrafted 3D sculpting and hand-painting studio in Jalandhar, Punjab, India. By creating an order, requesting a quote, or signing in, you agree to these Terms & Conditions alongside our Privacy Policy, Cookie Policy, and Return & Refund Policy.",
      <>
        Primary studio contact:{" "}
        <a href="mailto:orders@dikor.in" className="font-semibold text-charcoal underline">
          orders@dikor.in
        </a>{" "} and WhatsApp +91 98780 70123.
      </>,
    ],
  },
  {
    title: "2. Custom Made-to-Order Products & Pricing",
    body: [
      "Pet miniature prices depend on the size you select. Your total includes a personalised name and insured delivery across India.",
      DISPLAY_BASE_POLICY,
      "Contact us on WhatsApp within 24 hours of placing your order to request cancellation. The studio may approve a request only if work has not started. Once we begin making your miniature, we can’t cancel the order.",
      "We confirm custom gift quotes on WhatsApp before payment.",
      "Handcrafted Variation: Each miniature is sculpted and painted by hand from your photographs. Minor organic brush and sculpted likeness variations are natural qualities of bespoke studio work.",
    ],
  },
  {
    title: "3. Reference Photos & WhatsApp Guest Orders",
    body: [
      "Sign in to upload photos together at checkout or later in My Orders. Front, left, right and back views are recommended.",
      "WhatsApp Guest Orders: Customers ordering as guests without signing in submit order details online and share reference photographs directly inside our official WhatsApp chat (+91 98780 70123), keeping website media storage lean.",
      "We share updates and the approval video on WhatsApp. Reply there to approve or request changes before dispatch.",
    ],
  },
  {
    title: "4. Payment",
    body: [
      "Pay in full before production. Online checkout uses Razorpay in INR and accepts UPI, cards and netbanking.",
      <>
        Cash on Delivery is unavailable for custom sculpted work. Payment gateway receipts and verified DIKOR tax invoices remain accessible in your account and order link. Review the full flow on our{" "}
        <Link href="/how-to-order" className="font-semibold text-rosegold-dark underline">
          How to Order
        </Link>{" "}
        page.
      </>,
    ],
  },
  {
    title: "5. Craft Turnaround, Shipping & 48-Hour Unboxing Cover",
    body: [
      `Crafting takes approximately ${DISPATCH_DAYS} days in our Jalandhar studio, followed by 3-9 days of insured courier transit across India (${DELIVERY_WINDOW_TEXT} total estimated turnaround, subject to regional courier conditions).`,
      "Because custom pieces are sculpted exclusively for your pet, finished orders are non-returnable after video sign-off. However, every shipment includes insured cushioned packaging; if transit damage occurs, share a continuous unedited unboxing video within 48 hours of delivery for a free repair or replacement.",
    ],
  },
  {
    title: "6. Governing Law & Jurisdiction",
    body: [
      "These Terms & Conditions are governed by the laws of India, including the Consumer Protection Act, 2019 and applicable data protection regulations. Any disputes shall be subject to the exclusive jurisdiction of the courts in Jalandhar, Punjab, India.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-32 md:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Terms & Conditions", url: "https://dikor.in/terms-and-conditions" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow="DIKOR · A Brand of Qanimo"
        title="Terms & Conditions"
        sub="Clear terms governing custom PLA miniatures, checkout payment terms, guest WhatsApp orders, photo retention, and pan-India insured delivery."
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
        <span>Effective for dikor.in · A Brand of Qanimo (Jalandhar, India)</span>
        <div className="flex flex-wrap gap-4">
          <Link href="/how-to-order" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            How to Order
          </Link>
          <Link href="/privacy-policy" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Privacy Policy
          </Link>
          <Link href="/cookie-policy" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Cookie Policy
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
