import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms and Conditions for DIKOR: custom 3D printed PLA pet miniatures, checkout payment terms, photo guidelines, and 48-hour damage replacement.",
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
        </a>{" "}
        (support alias:{" "}
        <a href="mailto:dikorgifts@gmail.com" className="font-semibold text-charcoal underline">
          dikorgifts@gmail.com
        </a>
        ) and WhatsApp +91 98780 70123.
      </>,
    ],
  },
  {
    title: "2. Custom Made-to-Order Products & Pricing",
    body: [
      "Dogs & Cats Miniatures: Fixed pricing of ₹2,600 for 5-inch and ₹3,300 for 6-inch replicas, 3D printed in PLA, hand-painted in acrylic, and inclusive of a free personalised name plus insured pan-India courier delivery.",
      "Display Bases & Custom Gifting: Optional standalone Display Base pedestals and bespoke Gifting items are sold separately under Gifting, either at listed catalog prices or quoted directly with you on WhatsApp prior to payment.",
      "Handcrafted Variation: Each miniature is sculpted and painted by hand from your photographs. Minor organic brush and sculpted likeness variations are natural qualities of bespoke studio work.",
    ],
  },
  {
    title: "3. Reference Photos & WhatsApp Guest Orders",
    body: [
      "Signed-In Web Orders: Uploading high-resolution reference photos to your DIKOR account requires signing in via Google or Email OTP. For Dogs & Cats, we request 4 angles (Eye-Level Front, Left Side Profile, Right Side Profile, Tail View) to ensure accurate 360-degree likeness.",
      "WhatsApp Guest Orders: Customers ordering as guests without signing in submit order details online and share reference photographs directly inside our official WhatsApp chat (+91 98780 70123), keeping website media storage lean.",
      "Media Retention: Reference photos beyond your 1 primary recognition image are automatically purged 30 days after order creation. Approved 360-degree craft proof videos are removed 7 days after confirmed delivery; please download your proof video before that window expires.",
    ],
  },
  {
    title: "4. Checkout Payments & Partial Advance Policy",
    body: [
      "All online payments in INR are processed via Razorpay (UPI, cards, and netbanking). Partial advance payments (such as 75% advance upfront with the remaining balance settled after 360-degree video approval) apply only to select bespoke crafted products; for applicable products, customers can choose between the product's minimum advance (70%-100%) and full 100% payment at checkout, while other items may require full payment upfront.",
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
