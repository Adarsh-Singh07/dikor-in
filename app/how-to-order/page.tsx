"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Camera, Check, Home, Ruler, Truck } from "lucide-react";
import DesignShowcase from "@/components/DesignShowcase";
import PhotoGuide from "@/components/PhotoGuide";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import {
  DELIVERY_WINDOW_TEXT,
  DISPATCH_DAYS,
  INCLUDED_ALWAYS,
  whatsappOrderLink,
} from "@/lib/catalog";

const SCALE_COMPARATOR = [
  {
    inches: '5"',
    cm: "12.7 cm",
    title: "5-inch Keepsake",
    price: "₹2,600",
    barHeight: "h-28",
    note: "Compact desk and shelf presence, PLA 3D printed and hand-painted with free personalised name included.",
  },
  {
    inches: '6"',
    cm: "15.2 cm",
    title: "6-inch Collector",
    price: "₹3,300",
    barHeight: "h-36",
    note: "20% taller proportion giving sculptors extra room for fur texture, collar hardware, and facial likeness.",
  },
];

const QUICK_PHOTO_TIPS = [
  {
    label: "Lighting",
    text: "Shoot outdoors in shade or beside a bright window so coat tones stay true without harsh flash glare.",
  },
  {
    label: "Camera height",
    text: "Crouch to your pet's eye and chest level instead of shooting from straight overhead.",
  },
  {
    label: "Extra detail",
    text: "Add optional close-ups for name tags, heterochromia eyes, paw spots, or favourite collar.",
  },
];

function SearchParamsSync({
  setFromOrder,
  setActiveStep,
}: {
  setFromOrder: (v: boolean) => void;
  setActiveStep: (v: "2" | "3" | null) => void;
}) {
  const searchParams = useSearchParams();
  const from = searchParams.get("from") === "order";
  const step = searchParams.get("step");
  const activeStep = step === "2" || step === "3" ? step : null;
  useEffect(() => {
    setFromOrder(from);
    setActiveStep(activeStep);
  }, [from, activeStep, setFromOrder, setActiveStep]);
  return null;
}

export default function HowToOrderPage() {
  const [fromOrder, setFromOrder] = useState(false);
  const [activeStep, setActiveStep] = useState<"2" | "3" | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    document.title = "How to Order · DIKOR";
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!activeStep || typeof window === "undefined") return;
    const targetId = activeStep === "2" ? "size-guide" : "photo-guide";
    const el = document.getElementById(targetId);
    if (!el) return;
    const timer = window.setTimeout(() => {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [activeStep, prefersReducedMotion]);

  const jumpButtonCls = (highlighted: boolean) =>
    `inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border px-3.5 py-2 text-xs font-bold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2 ${
      highlighted
        ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
        : "border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917] hover:bg-[#FAF7F2]"
    }`;

  return (
    <div className="bg-[#FAF5EC] pb-28 pt-20 md:pt-24">
      <Suspense fallback={null}>
        <SearchParamsSync setFromOrder={setFromOrder} setActiveStep={setActiveStep} />
      </Suspense>
      {/* Prominent Top Action Bar */}
      <div className="border-b border-[#1C1917]/15 bg-[#FAF7F2] md:sticky md:top-16 md:z-30">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-3.5 md:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            {fromOrder ? (
              <Link
                href="/order"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm bg-[#1C1917] px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Back to Order Builder</span>
              </Link>
            ) : (
              <Link
                href="/order"
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-[#1C1917] px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
              >
                Order Yours
              </Link>
            )}

            <Link
              href="/"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-[#1C1917]/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-[#1C1917] transition-colors hover:border-[#1C1917] hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
            >
              <Home className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Home</span>
            </Link>

            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-[#1C1917]/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-[#57534E] transition-colors hover:border-[#1C1917] hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
            >
              Craft Process
            </Link>

            {fromOrder && (
              <span className="text-xs font-medium text-[#57534E]">
                Return to Your Order anytime: your draft &amp; photos stay saved automatically.
              </span>
            )}
          </div>

          {/* Anchor Jump Buttons */}
          <nav aria-label="Guide sections" className="flex flex-wrap items-center gap-2">
            <a href="#size-guide" className={jumpButtonCls(activeStep === "2")}>
              <Ruler className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Size &amp; Finish</span>
            </a>
            <a href="#photo-guide" className={jumpButtonCls(activeStep === "3")}>
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>4 Photo Angles</span>
            </a>
            <a href="#delivery-guide" className={jumpButtonCls(false)}>
              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Delivery Estimator</span>
            </a>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 pt-10 md:px-8 md:pt-12">
        {/* Contextual Banner when coming from Order Builder */}
        {fromOrder && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-sm border border-[#9E7B34]/45 bg-white px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7C6510]">
                Order Builder Draft Saved
              </p>
              <p className="mt-1 text-sm text-[#1C1917]">
                {activeStep === "2"
                  ? "Checking Step 2 (Size & Finish): compare 5-inch and 6-inch heights below, then return to your order."
                  : activeStep === "3"
                    ? "Checking Step 3 (4 Photo Angles): review all four required camera angles below, then return to upload or choose WhatsApp guest checkout."
                    : "Review sizes, photo angles, or delivery timing below. Your Order Builder draft stays saved automatically."}
              </p>
            </div>
            <Link
              href="/order"
              className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#1C1917] bg-[#FAF7F2] px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[#1C1917] transition-colors hover:bg-[#1C1917] hover:text-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
            >
              Return to Your Order
            </Link>
          </div>
        )}

        {/* Page Header */}
        <header className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#934F5B]">
            How to Order · DIKOR
          </p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-[#1C1917] sm:text-4xl md:text-5xl">
            Prepare your scale, 4 photos, and delivery date.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E] sm:text-base">
            Every custom dog or cat miniature is PLA 3D printed and hand-painted in {DISPATCH_DAYS} studio days, verified with a 360-degree turntable video before packing, and delivered across India in {DELIVERY_WINDOW_TEXT}.
          </p>
          <div className="mt-5 h-px w-20 bg-[#C9A227]" />
        </header>

        {/* SECTION 1: #size-guide */}
        <section id="size-guide" className="mt-12 scroll-mt-40 border-t border-[#1C1917]/15 pt-10">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#7C6510]">
              Step 1 of Guide · Size &amp; Finish
            </p>
            <h2 className="mt-2 font-display text-3xl text-[#1C1917] md:text-4xl">
              Gallery preview &amp; 5&quot; vs 6&quot; scale
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Inspect real studio finishes and compare both fixed pet miniature heights side by side before configuring your piece.
            </p>
          </div>

          <DesignShowcase
            embedded
            ctaHref="/order"
            ctaLabel={fromOrder ? "Return to Your Order" : "Order Yours"}
          />

          {/* Visual 5" (₹2,600) vs 6" (₹3,300) Height Comparator */}
          <div className="mt-12 rounded-sm border border-[#1C1917]/15 bg-white p-5 sm:p-7 md:p-8">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#934F5B]">
                  Visual Height Comparator
                </p>
                <h3 className="mt-1.5 font-display text-2xl text-[#1C1917] sm:text-3xl">
                  5-inch (₹2,600) vs 6-inch (₹3,300)
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                  Both sizes are sculpted in durable PLA, hand-painted in layered acrylic, and include a free personalised name.
                </p>

                {/* Architectural proportional bar + ruler SVG */}
                <div className="mt-6 rounded-sm border border-[#1C1917]/10 bg-[#FAF7F2] p-4">
                  <svg
                    viewBox="0 0 360 190"
                    className="h-auto w-full"
                    role="img"
                    aria-label="Proportional height comparison showing 5 inch keepsake at 12.7 cm next to 6 inch collector at 15.2 cm"
                  >
                    {/* Ruler column */}
                    <line x1="40" y1="22" x2="40" y2="162" stroke="#9E7B34" strokeWidth="2" />
                    {[0, 1, 2, 3, 4, 5, 6].map((mark) => {
                      const y = 162 - mark * 22;
                      return (
                        <g key={mark}>
                          <line x1="34" y1={y} x2="46" y2={y} stroke="#2A2320" strokeWidth={mark >= 5 ? "1.6" : "1"} />
                          <text x="28" y={y + 3} textAnchor="end" fill="#57534E" fontSize="9" fontWeight="700">
                            {mark}&quot;
                          </text>
                        </g>
                      );
                    })}

                    {/* Dashed reference guides */}
                    <line x1="46" y1="52" x2="184" y2="52" stroke="#9E7B34" strokeWidth="1.2" strokeDasharray="4 3" />
                    <line x1="46" y1="30" x2="314" y2="30" stroke="#934F5B" strokeWidth="1.2" strokeDasharray="4 3" />
                    <line x1="40" y1="162" x2="334" y2="162" stroke="#2A2320" strokeWidth="2" />

                    {/* 5" Block */}
                    <rect x="88" y="52" width="84" height="110" rx="2" fill="#F3ECE1" stroke="#2A2320" strokeWidth="1.6" />
                    <text x="130" y="96" textAnchor="middle" fill="#1C1917" fontSize="20" fontWeight="700">
                      5&quot;
                    </text>
                    <text x="130" y="116" textAnchor="middle" fill="#7C6510" fontSize="11" fontWeight="700">
                      ₹2,600
                    </text>
                    <text x="130" y="133" textAnchor="middle" fill="#57534E" fontSize="9">
                      12.7 cm tall
                    </text>

                    {/* 6" Block */}
                    <rect x="218" y="30" width="92" height="132" rx="2" fill="#2A2320" />
                    <text x="264" y="84" textAnchor="middle" fill="#FAF5EC" fontSize="22" fontWeight="700">
                      6&quot;
                    </text>
                    <text x="264" y="106" textAnchor="middle" fill="#E9CE7A" fontSize="11.5" fontWeight="700">
                      ₹3,300
                    </text>
                    <text x="264" y="124" textAnchor="middle" fill="#FAF5EC" fillOpacity="0.82" fontSize="9">
                      15.2 cm (+20%)
                    </text>
                  </svg>
                </div>

                <p className="mt-3 text-xs font-medium text-[#57534E]">
                  * Display base sold separately under Gifting.{" "}
                  <a
                    href={whatsappOrderLink("Hi DIKOR! I would like a quote for a standalone Display Base pedestal.")}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#934F5B] underline underline-offset-4 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510]"
                  >
                    Request Display Base quote on WhatsApp
                  </a>
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">
                {SCALE_COMPARATOR.map((scale) => (
                  <div
                    key={scale.inches}
                    className="flex flex-col justify-between rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2] p-5"
                  >
                    <div>
                      <div className="flex h-40 items-end justify-center border-b border-[#1C1917]/10 pb-3">
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex w-16 ${scale.barHeight} items-center justify-center rounded-sm border-2 border-[#2A2320] bg-[#F3ECE1] font-display text-2xl text-[#1C1917]`}
                          >
                            {scale.inches}
                          </div>
                          <span className="mt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#57534E]">
                            Approx. {scale.cm}
                          </span>
                        </div>
                      </div>
                      <div className="mt-4 flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-xl text-[#1C1917]">{scale.title}</h4>
                        <span className="font-display text-2xl text-[#7C6510]">{scale.price}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{scale.note}</p>
                    </div>
                    <p className="mt-4 border-t border-[#1C1917]/10 pt-3 text-xs font-medium text-[#57534E]">
                      * Display base sold separately under Gifting
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: #photo-guide */}
        <section id="photo-guide" className="mt-16 scroll-mt-40 border-t border-[#1C1917]/15 pt-12">
          <PhotoGuide embedded />

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {QUICK_PHOTO_TIPS.map((tip) => (
              <div key={tip.label} className="rounded-sm border border-[#1C1917]/10 bg-white p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7C6510]">
                  {tip.label}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{tip.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: #delivery-guide */}
        <section id="delivery-guide" className="mt-16 scroll-mt-40 border-t border-[#1C1917]/15 pt-12">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#934F5B]">
              Step 3 of Guide · Delivery &amp; Inclusions
            </p>
            <h2 className="mt-2 font-display text-3xl text-[#1C1917] md:text-4xl">
              Estimate your PIN arrival &amp; what is included
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Every piece spends {DISPATCH_DAYS} days in Jalandhar sculpting, PLA printing, painting, and 360-degree video sign-off before insured dispatch.
            </p>
          </div>

          <div className="grid items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <DeliveryEstimator />
            </div>

            <aside className="rounded-sm border border-[#1C1917]/15 bg-white p-6 md:p-7 lg:col-span-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7C6510]">
                Included In Every Order
              </p>
              <h3 className="mt-1.5 font-display text-2xl text-[#1C1917]">
                Craft &amp; shipping standard
              </h3>
              <ul className="mt-5 space-y-3.5">
                {INCLUDED_ALWAYS.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-[#1C1917]">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#F3ECE1] text-[#7C6510]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-[#1C1917]/10 pt-5">
                <p className="text-xs leading-relaxed text-[#57534E]">
                  Want to see each sculpting and 360-degree approval milestone step by step?{" "}
                  <Link
                    href="/how-it-works"
                    className="font-semibold text-[#934F5B] underline underline-offset-4 hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510]"
                  >
                    Open the 5-stage Craft Process
                  </Link>
                  .
                </p>
              </div>
            </aside>
          </div>
        </section>

        {/* Bottom Return / Order Action Strip */}
        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-sm border border-[#1C1917]/15 bg-white p-6 md:p-8">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl text-[#1C1917] sm:text-3xl">
              {fromOrder ? "Ready to finish your order?" : "Ready to configure your miniature?"}
            </h2>
            <p className="mt-1.5 text-sm text-[#57534E]">
              {fromOrder
                ? "Head straight back to the Order Builder. Everything you entered or uploaded remains saved in your draft."
                : "Choose Dog, Cat, or Gifting, upload your 4 photos online or send them on WhatsApp, and check your 360-degree proof video before dispatch."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-[#1C1917]/20 bg-[#FAF7F2] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#1C1917] transition-colors hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
            >
              View Craft Process
            </Link>
            <Link
              href="/order"
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-[#1C1917] px-7 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6510] focus-visible:ring-offset-2"
            >
              {fromOrder ? "Back to Order Builder" : "Order Yours"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
