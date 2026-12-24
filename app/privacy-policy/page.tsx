import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Privacy Policy for DIKOR (A Brand of Qanimo): customer data, Email OTP & Google sign-in, Razorpay payments, and 30-day photo retention.",
  openGraph:{"type": "website", "siteName": "DIKOR", "locale": "en_IN", "title": "Privacy Policy · DIKOR", "description": "Privacy Policy for DIKOR (A Brand of Qanimo): customer data, Email OTP & Google sign-in, Razorpay payments, and 30-day photo retention.", "url": "https://dikor.in/privacy-policy", "images": ["/og/dikor-og.png"]},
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
      "Your contact details, delivery address, pet or subject name and order notes.",
      "Reference photos you share and videos we create to show your finished piece.",
    ],
  },
  {
    title: "3. Payment Security (Razorpay)",
    body: [
      "Razorpay processes full upfront payments online in INR.",
      "DIKOR does not collect, process, or store your credit/debit card numbers, CVV, netbanking passwords, or UPI PINs on our servers. We store only Razorpay order references, payment IDs, amounts, and verification timestamps for tax invoicing and fraud prevention.",
    ],
  },
  {
    title: "4. Photos and videos",
    body: [
      "Reference Photos (30-Day Cleanup): All uploaded reference photos beyond your primary recognition image are automatically purged from active media storage 30 days after order creation. We keep 1 main front recognition photo alongside your order summary and tax invoice so you and our support team can identify the keepsake later.",
      "We send order updates and approval videos via WhatsApp. Messages and media there are subject to WhatsApp’s privacy terms and your chat settings.",
    ],
  },
  {
    title: "5. Communications & Service Providers",
    body: [
      "We share only the data strictly required to fulfil your order with trusted infrastructure providers: Supabase & PostgreSQL (authentication and order database), Cloudflare R2 / Supabase Storage (encrypted media storage), Resend (transactional OTP, receipts and invoices), Razorpay (payment processing), and Indian courier partners such as BlueDart Express (shipping label and AWB delivery tracking).",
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
        </a>{" "} or messaging our studio via the{" "}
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
