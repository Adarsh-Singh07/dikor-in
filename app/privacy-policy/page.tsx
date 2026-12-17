import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for DIKOR (A Brand of Qanimo): customer data, Email OTP & Google sign-in, Razorpay payments, and 30-day photo retention.",
  alternates: { canonical: "/privacy-policy" },
};

const SECTIONS: { title: string; body: ReactNode[] }[] = [
  {
    title: "1. Who We Are",
    body: [
      "DIKOR (accessible at dikor.in) is A Brand of Qanimo, operating a custom 3D printing and hand-painting studio in Jalandhar, Punjab, India. This Privacy Policy explains how we collect, use, store, and automatically purge personal information and pet/subject media when you use our website or place an order.",
    ],
  },
  {
    title: "2. Information We Collect",
    body: [
      "Account & Authentication Data: When you sign in using Email OTP or Google Sign-In (powered by Supabase Authentication), we collect your email address and display name to create your DIKOR order account and link any prior guest orders placed with the same email.",
      "Order & Delivery Information: Your name, WhatsApp/phone number, email address, delivery city, 6-digit PIN code, and studio customisation notes (such as pet name or free personalised name text).",
      "Reference Media: Photos uploaded by you across the 4 craft angles (Eye-Level Front, Left Side Profile, Right Side Profile, Tail View) plus optional close-ups, and custom 360-degree craft proof videos created by our studio.",
    ],
  },
  {
    title: "3. Payment Security (Razorpay)",
    body: [
      "All online checkout, advance, and balance payments in INR are processed through Razorpay Software Private Limited. Partial advance payments (such as 75% advance upfront with the remaining balance settled after 360-degree video approval) apply only to select bespoke crafted products; for applicable products, customers can choose between the product's minimum advance (70%-100%) and full 100% payment at checkout, while other items may require full payment upfront.",
      "DIKOR does not collect, process, or store your credit/debit card numbers, CVV, netbanking passwords, or UPI PINs on our servers. We store only Razorpay order references, payment IDs, amounts, and verification timestamps for tax invoicing and fraud prevention.",
    ],
  },
  {
    title: "4. Photo & Proof Video Retention Schedule",
    body: [
      "Reference Photos (30-Day Cleanup): All uploaded reference photos beyond your primary recognition image are automatically purged from active media storage 30 days after order creation. We keep 1 main front recognition photo alongside your order summary and tax invoice so you and our support team can identify the keepsake later.",
      "360-Degree Craft Proof Videos (7-Day Post-Delivery Cleanup): Your 360-degree studio approval video is automatically removed from our servers 7 days after your order is marked delivered. Customers are notified inside the order dashboard and encouraged to download the proof video before the 7-day window closes.",
    ],
  },
  {
    title: "5. Communications & Service Providers",
    body: [
      "We share only the data strictly required to fulfil your order with trusted infrastructure providers: Supabase & PostgreSQL (authentication and order database), Cloudflare R2 / Supabase Storage (encrypted media storage), Resend (transactional OTP, receipt, status, and cleanup emails), Razorpay (payment processing), and Indian courier partners such as BlueDart Express (shipping label and AWB delivery tracking).",
      "We never sell, rent, or trade your personal details or pet photos to third-party advertisers.",
    ],
  },
  {
    title: "6. Your Rights & Contact",
    body: [
      <>
        Under applicable Indian data protection laws (including the Digital Personal Data Protection Act), you may request access to, correction of, or early deletion of your personal data and remaining order photos by emailing{" "}
        <a href="mailto:orders@dikor.in" className="font-semibold text-charcoal underline">
          orders@dikor.in
        </a>{" "}
        (or support alias{" "}
        <a href="mailto:dikorgifts@gmail.com" className="font-semibold text-charcoal underline">
          dikorgifts@gmail.com
        </a>
        ) or messaging our studio via the{" "}
        <Link href="/contact" className="font-semibold text-rosegold-dark underline">
          Contact
        </Link>{" "}
        page.
      </>,
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 pb-28 pt-32 md:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Privacy Policy", url: "https://dikor.in/privacy-policy" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow="DIKOR · A Brand of Qanimo"
        title="Privacy Policy"
        sub="How DIKOR collects, secures, and automatically cleans up customer data, authentication records, and pet media."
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
          <Link href="/terms-and-conditions" className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline">
            Terms &amp; Conditions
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
