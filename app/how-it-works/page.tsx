import Link from "next/link";
import { SectionHeading } from "@/components/ui";
import DeliveryEstimator from "@/components/DeliveryEstimator";
import { FLOW_STEPS, INCLUDED_ALWAYS } from "@/lib/catalog";

const SCALES = [
  {
    inches: '5"',
    heightPct: "h-28",
    label: "5-inch Keepsake",
    price: "₹2,600",
    fit: "Compact desk & shelf presence with engraved walnut plinth.",
  },
  {
    inches: '6"',
    heightPct: "h-36",
    label: "6-inch Collector Scale",
    price: "₹3,300",
    fit: "20% taller sculpture allowing sharper fur, collar & expression work.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <SectionHeading
        title="From phone photo to doorstep"
        sub="7 days sculpting, resin printing & hand-painting before dispatch. Delivered across India in 9–12 days."
      />

      {/* Visual 5-step process */}
      <div className="grid gap-8 md:grid-cols-5 md:gap-6">
        {FLOW_STEPS.map((s) => (
          <div key={s.n} className="border-t-2 border-charcoal pt-5">
            <span className="inline-flex h-10 w-10 items-center justify-center bg-charcoal font-display text-xl text-cream">
              {s.n}
            </span>
            <h3 className="mt-4 font-display text-2xl leading-snug text-charcoal">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-charcoal-muted">{s.copy}</p>
            {s.eta && (
              <p className="mt-3 text-xs font-bold uppercase tracking-[0.16em] text-gold-dark">
                {s.eta}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Visual 5" vs 6" Size Comparison + Real Studio Photo */}
      <section className="mt-16 grid items-center gap-10 border-t border-charcoal/15 pt-14 lg:grid-cols-12">
        <div className="overflow-hidden bg-cream-dark lg:col-span-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/pets-group.webp"
            alt="Finished DIKOR pet miniatures on display"
            className="aspect-[4/3] w-full object-contain"
            loading="lazy"
          />
        </div>
        <div className="lg:col-span-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-rosegold-dark">
            Two fixed pet sizes
          </p>
          <h2 className="mt-2 font-display text-3xl text-charcoal md:text-4xl">
            Compare 5-inch vs 6-inch scale
          </h2>
          <div className="mt-6 grid grid-cols-2 gap-6">
            {SCALES.map((s) => (
              <div key={s.inches} className="border border-charcoal/15 bg-white p-5">
                <div className="flex h-40 items-end justify-center border-b border-charcoal/10 pb-3">
                  <div className="flex flex-col items-center">
                    <div className={`w-16 ${s.heightPct} border-2 border-charcoal bg-cream-dark flex items-center justify-center font-display text-2xl text-charcoal`}>
                      {s.inches}
                    </div>
                    <div className="mt-1 h-2 w-24 bg-charcoal" />
                  </div>
                </div>
                <p className="mt-4 font-display text-2xl text-gold-dark">{s.price}</p>
                <p className="mt-1 text-sm font-bold text-charcoal">{s.label}</p>
                <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">{s.fit}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Delivery Estimator */}
      <section className="mt-16 border-t border-charcoal/15 pt-14">
        <DeliveryEstimator />
      </section>

      {/* Included checklist */}
      <div className="mx-auto mt-14 max-w-3xl border-t border-charcoal/15 pt-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">Included in every order</p>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm text-charcoal-soft sm:grid-cols-2">
          {INCLUDED_ALWAYS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <div className="mt-12 text-center">
        <Link
          href="/order"
          className="inline-flex min-h-[44px] items-center rounded-full bg-charcoal px-7 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black"
        >
          Start your order
        </Link>
      </div>
    </div>
  );
}
