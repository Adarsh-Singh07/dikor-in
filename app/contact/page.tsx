import type { Metadata } from "next";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Clock, Phone } from "lucide-react";
import { SectionHeading } from "@/components/ui";
import { BreadcrumbJsonLd } from "@/components/JsonLd";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS, INSTAGRAM_HANDLE, whatsappOrderLink } from "@/lib/catalog";
import { INSTAGRAM_URL } from "@/lib/client";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact DIKOR (A Brand of Qanimo) in Jalandhar, Punjab for custom 3D pet miniatures, Display Base quotes, and order support.",
  alternates: { canonical: "/contact" },
};

const QUICK_WHATSAPP_TOPICS = [
  {
    label: "New Dog / Cat Miniature Inquiry",
    note: "Ask about poses, 5-inch vs 6-inch sizing, or uploading 4 angles.",
    prefill: "Hi DIKOR! I would like to ask about ordering a custom dog or cat miniature.",
  },
  {
    label: "Display Base / Custom Gifting Quote",
    note: "Get pricing for a standalone Display Base pedestal or bespoke 3D gift.",
    prefill: "Hi DIKOR! I would like a quote for a standalone Display Base pedestal or custom 3D gift.",
  },
  {
    label: "Existing Order Support",
    note: "Share your Order ID (e.g. DKR-2026-...) for studio or courier updates.",
    prefill: "Hi DIKOR Studio! I need an update on my existing order (#DKR-...).",
  },
];

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://dikor.in/" },
          { name: "Contact", url: "https://dikor.in/contact" },
        ]}
      />
      <SectionHeading
        as="h1"
        eyebrow="DIKOR · A Brand of Qanimo"
        title="Contact our Jalandhar studio"
        sub="Talk directly with our studio artists for custom gifting quotes, Display Base pedestals, photo checks, or order support."
      />

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <div className="border border-charcoal/15 bg-white p-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
              Studio &amp; Legal Entity
            </p>
            <h2 className="mt-2 font-display text-2xl text-charcoal">
              DIKOR · A Brand of Qanimo
            </h2>
            <dl className="mt-5 space-y-4 text-sm text-charcoal-soft">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-rosegold-dark" aria-hidden />
                <div>
                  <dt className="font-semibold text-charcoal">Crafting Studio</dt>
                  <dd className="text-charcoal-muted">Jalandhar, Punjab 144001, India</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-rosegold-dark" aria-hidden />
                <div>
                  <dt className="font-semibold text-charcoal">Turnaround &amp; Hours</dt>
                  <dd className="text-charcoal-muted">
                    {DISPATCH_DAYS} days studio crafting + courier transit ({DELIVERY_WINDOW_TEXT} total). Support daily 10:00 AM - 7:30 PM IST.
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-rosegold-dark" aria-hidden />
                <div>
                  <dt className="font-semibold text-charcoal">Email</dt>
                  <dd className="space-y-1">
                    <a
                      href="mailto:orders@dikor.in?subject=DIKOR%20Order%20Inquiry"
                      className="inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline"
                    >
                      orders@dikor.in
                    </a>
                    <a
                      href="mailto:dikorgifts@gmail.com?subject=DIKOR%20Support%20Inquiry"
                      className="flex min-h-[44px] items-center text-xs text-charcoal-muted underline"
                    >
                      Support alias: dikorgifts@gmail.com
                    </a>
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-rosegold-dark" aria-hidden />
                <div>
                  <dt className="font-semibold text-charcoal">Phone, WhatsApp &amp; Instagram</dt>
                  <dd className="space-y-1">
                    <a
                      href="tel:+919878070123"
                      className="flex min-h-[44px] items-center gap-2 font-semibold text-charcoal underline"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0 text-rosegold-dark" aria-hidden />
                      +91 98780 70123 (Call)
                    </a>
                    <a
                      href={whatsappOrderLink("Hi DIKOR Studio! I have a question.")}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] items-center font-semibold text-charcoal underline"
                    >
                      +91 98780 70123 (WhatsApp)
                    </a>
                    <a
                      href={INSTAGRAM_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-[44px] items-center text-charcoal-muted underline"
                    >
                      {INSTAGRAM_HANDLE} on Instagram
                    </a>
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="border border-charcoal/15 bg-white p-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-rosegold-dark">
              Direct Prefilled WhatsApp
            </p>
            <div className="mt-4 space-y-3">
              {QUICK_WHATSAPP_TOPICS.map((topic) => (
                <a
                  key={topic.label}
                  href={whatsappOrderLink(topic.prefill)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[44px] flex-col justify-center border border-charcoal/15 bg-cream/50 p-4 transition hover:border-charcoal"
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-bold text-charcoal">
                    {topic.label}
                    <MessageCircle className="h-4 w-4 shrink-0 text-rosegold-dark" aria-hidden />
                  </span>
                  <span className="mt-1 text-xs text-charcoal-muted">{topic.note}</span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <DeliveryEstimator />

          <div className="border border-charcoal/15 bg-white p-6">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
              Helpful Links
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link
                href="/order"
                className="flex min-h-[44px] items-center justify-between border border-charcoal/15 px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-charcoal"
              >
                <span>Start Custom Order</span>
                <span className="text-xs text-rosegold-dark">Open</span>
              </Link>
              <Link
                href="/dashboard"
                className="flex min-h-[44px] items-center justify-between border border-charcoal/15 px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-charcoal"
              >
                <span>Track My Orders</span>
                <span className="text-xs text-rosegold-dark">Open</span>
              </Link>
              <Link
                href="/terms-and-conditions"
                className="flex min-h-[44px] items-center justify-between border border-charcoal/15 px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-charcoal"
              >
                <span>Terms &amp; Conditions</span>
                <span className="text-xs text-charcoal-muted">Read</span>
              </Link>
              <Link
                href="/privacy-policy"
                className="flex min-h-[44px] items-center justify-between border border-charcoal/15 px-4 py-3 text-sm font-semibold text-charcoal transition hover:border-charcoal"
              >
                <span>Privacy Policy</span>
                <span className="text-xs text-charcoal-muted">Read</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
