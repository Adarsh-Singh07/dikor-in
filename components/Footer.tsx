import Link from "next/link";
import { Logo } from "./ui";
import { WHATSAPP_URL, INSTAGRAM_URL } from "@/lib/client";
import { DELIVERY_WINDOW_TEXT, DISPATCH_DAYS } from "@/lib/catalog";

export default function Footer() {
  return (
    <footer className="bg-charcoal pb-24 text-cream/80 print:hidden">
      <div className="mx-auto max-w-7xl px-5 pt-14 md:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1.2fr]">
          <div>
            <Logo dark />
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-gold-light">
              DIKOR · A Brand of Qanimo
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-cream/70">
              PLA 3D printed and hand-painted dog and cat miniatures plus custom 3D gifts crafted in Jalandhar.
            </p>
          </div>
          <nav aria-label="Shop">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">Shop</p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link href="/order" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Order Yours
                </Link>
              </li>
              <li>
                <Link href="/how-to-order" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  How to Order
                </Link>
              </li>
              <li>
                <Link href="/size-and-photo-guide" className="inline-flex min-h-11 items-center hover:text-gold-light">
                  Size &amp; photo guide
                </Link>
              </li>
              <li>
                <Link href="/gallery" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Gallery
                </Link>
              </li>
              <li>
                <Link href="/testimonials" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Testimonials
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Craft process
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label="Help">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">Help</p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link href="/about" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  About DIKOR
                </Link>
              </li>
              <li>
                <Link href="/faq" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Prices &amp; FAQ
                </Link>
              </li>
              <li>
                <Link
                  href="/#delivery-estimator"
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  Delivery estimator
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Contact us
                </Link>
              </li>
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  WhatsApp support
                </a>
              </li>
            </ul>
          </nav>
          <nav aria-label="Policies">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">Policies</p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <Link
                  href="/terms-and-conditions"
                  prefetch={false}
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/privacy-policy" prefetch={false} className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/cookie-policy" prefetch={false} className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Cookie Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/return-refund-policy"
                  prefetch={false}
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  Return &amp; Refund Policy
                </Link>
              </li>
            </ul>
          </nav>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">Studio &amp; Contact</p>
            <ul className="mt-3 space-y-1 text-sm">
              <li>
                <a href="tel:+919878070123" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Phone: +91 98780 70123
                </a>
              </li>
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  WhatsApp: +91 98780 70123
                </a>
              </li>
              <li>
                <a href="mailto:orders@dikor.in" className="inline-flex min-h-[44px] items-center hover:text-gold-light">
                  Email: orders@dikor.in
                </a>
              </li>
              <li>
                <a
                  href="mailto:dikorgifts@gmail.com"
                  className="inline-flex min-h-[44px] items-center text-cream/70 hover:text-gold-light"
                >
                  Support: dikorgifts@gmail.com
                </a>
              </li>
              <li>
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center hover:text-gold-light"
                >
                  Instagram: @dikor_in
                </a>
              </li>
              <li className="pt-1 text-xs text-cream/65">Jalandhar, Punjab · Dispatch in {DISPATCH_DAYS} days</li>
            </ul>
            <p className="mt-4 text-xs leading-relaxed text-cream/60">
              WhatsApp approval before shipping. Delivery in {DELIVERY_WINDOW_TEXT}.
            </p>
          </div>
        </div>
        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-cream/10 pt-6 text-xs text-cream/55 md:flex-row">
          <span>© {new Date().getFullYear()} DIKOR · A Brand of Qanimo · dikor.in</span>
          <span>Handcrafted in Jalandhar, India</span>
        </div>
      </div>
      <p
        aria-hidden="true"
        className="select-none whitespace-nowrap text-center font-grotesk text-[14vw] font-extrabold uppercase leading-none tracking-[-0.04em] text-cream/40"
      >
        DIKOR
      </p>
    </footer>
  );
}
