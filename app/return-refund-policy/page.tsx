import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import { whatsappOrderLink } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Return & Refund Policy",
  description:
    "Return, Cancellation & Refund Policy for DIKOR: custom PLA miniature rules, 360-degree pre-dispatch video approval, and 48h damage replacement.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Return & Refund Policy · DIKOR", "description": "Return, Cancellation & Refund Policy for DIKOR: custom PLA miniature rules, 360-degree pre-dispatch video approval, and 48h damage replacement.", "url": "https://dikor.in/return-refund-policy", "images": ["/og/dikor-og.png"]},
  alternates: { canonical: "/return-refund-policy" },
};

const SECTIONS: { title: string; body: ReactNode[] }[] = [
  {
    title: "1. Custom Made-to-Order Policy (Non-Returnable)",
    body: [
      "Every DIKOR dog miniature, cat miniature, and custom Gifting piece is sculpted from scratch, 3D printed in PLA, and hand-painted specifically from your pet or reference photos. Because each keepsake is personalised for you and cannot be resold, orders are non-returnable once sculpting, printing, or painting is complete.",
    ],
  },
  {
    title: "2. Approval before shipping",
    body: [
      "We send your video on WhatsApp before dispatch. Check the markings, likeness, posture and name.",
      "Reply there to approve or request free paint and detail changes. We ship only after approval.",
    ],
  },
  {
    title: "3. Order Cancellation, Payment & Refund Rules",
    body: [
      "Full payment is due before production.",
      "Contact us on WhatsApp within 24 hours of placing your order to request cancellation. The studio may approve a request only if work has not started. Once we begin making your miniature, we can’t cancel the order.",
      <>
        We confirm custom gift prices on WhatsApp. See{" "}
        <Link href="/how-to-order" className="font-semibold text-rosegold-dark underline">
          How to Order
        </Link>{" "}
        for full step-by-step guidance.
      </>,
    ],
  },
  {
    title: "4. 48-Hour Unboxing Transit Damage Replacement",
    body: [
      "All keepsakes ship in insured cushioned packaging. In the rare event your parcel arrives damaged in transit, DIKOR provides a free studio repair or full replacement.",
      <>
        To claim a transit damage replacement, please record a continuous, unedited unboxing video showing the sealed shipping label and damaged item, and share it with your Order ID within 48 hours of delivery via WhatsApp (+91 98780 70123) or email at{" "}
        <a href="mailto:orders@dikor.in" className="font-semibold text-charcoal underline">
          orders@dikor.in
        </a>{" "}.
      </>,
    ],
  },
  {
    title: "5. Refund Processing Timeline",
    body: [
      "Once a refund is approved by DIKOR (A Brand of Qanimo), it is initiated immediately via Razorpay back to your original payment method (UPI, card, or netbanking) and typically settles within 5 to 7 business days depending on your bank.",
    ],
  },
];

export default function ReturnRefundPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-32 md:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Return & Refund Policy", url: "https://dikor.in/return-refund-policy" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow="DIKOR · A Brand of Qanimo"
        title="Return, Cancellation & Refund Policy"
        sub="Clear terms for bespoke PLA keepsakes, 360-degree pre-dispatch video approval, cancellations, and 48-hour transit damage replacement."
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
        <span>DIKOR · A Brand of Qanimo · Jalandhar, Punjab</span>
        <div className="flex flex-wrap gap-4">
          <a
            href={whatsappOrderLink("Hi DIKOR Support! I have a question regarding an order return or transit replacement.")}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline"
          >
            WhatsApp Support
          </a>
          <Link href="/how-to-order" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            How to Order
          </Link>
          <Link href="/terms-and-conditions" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Terms &amp; Conditions
          </Link>
          <Link href="/privacy-policy" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Privacy Policy
          </Link>
          <Link href="/contact" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Contact Us
          </Link>
        </div>
      </div>
    </div>
  );
}
