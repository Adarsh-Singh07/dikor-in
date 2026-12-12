"use client";

import { useMemo, useState } from "react";
import { estimateDeliveryByPincode } from "@/lib/pincode";

const QUICK_PINS = [
  { pin: "110001", city: "New Delhi" },
  { pin: "400001", city: "Mumbai" },
  { pin: "560001", city: "Bengaluru" },
  { pin: "144001", city: "Jalandhar" },
];

export default function DeliveryEstimator({
  defaultPin = "",
  compact = false,
}: {
  defaultPin?: string;
  compact?: boolean;
}) {
  const [pinInput, setPinInput] = useState(defaultPin);
  const [touched, setTouched] = useState(false);

  const cleanPin = pinInput.replace(/\D/g, "").slice(0, 6);
  const estimate = useMemo(() => estimateDeliveryByPincode(cleanPin), [cleanPin]);
  const showInvalid = touched && cleanPin.length > 0 && !estimate;

  return (
    <div className={`border border-charcoal/15 bg-white ${compact ? "p-5" : "p-6 md:p-8"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rosegold-dark">
            Doorstep Arrival Estimator
          </p>
          <h3 className="mt-1 font-display text-2xl text-charcoal">
            When will your keepsake arrive?
          </h3>
        </div>
        <span className="text-xs font-semibold text-charcoal-muted">
          Dispatched from Jalandhar (144001)
        </span>
      </div>

      <p className="mt-2 text-sm text-charcoal-muted">
        Every piece spends 8 days in sculpting, PLA printing, painting, and approval before dispatch. Enter your 6-digit PIN code to add courier transit time.
      </p>

      <div className={`mt-4 flex flex-col gap-3 ${compact ? "" : "sm:flex-row"}`}>
        <label className="sr-only" htmlFor="dikor-pincode-input">
          6-digit delivery PIN code
        </label>
        <input
          id="dikor-pincode-input"
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={cleanPin}
          onChange={(e) => {
            setPinInput(e.target.value);
            if (!touched) setTouched(true);
          }}
          onBlur={() => setTouched(true)}
          placeholder="Enter 6-digit PIN (e.g. 400001)"
          className="min-h-[44px] w-full min-w-0 flex-1 rounded-sm border border-charcoal/20 bg-cream/40 px-4 py-2.5 text-sm font-medium tracking-wider text-charcoal placeholder:text-charcoal-muted/60 focus:border-charcoal focus:outline-none"
        />
        <div className="flex flex-wrap gap-2">
          {QUICK_PINS.map((q) => (
            <button
              key={q.pin}
              type="button"
              onClick={() => {
                setPinInput(q.pin);
                setTouched(true);
              }}
              className={`min-h-[44px] cursor-pointer rounded-sm border px-3 text-xs font-semibold transition ${
                cleanPin === q.pin
                  ? "border-charcoal bg-charcoal text-cream"
                  : "border-charcoal/15 bg-cream/40 text-charcoal-soft hover:border-charcoal"
              }`}
            >
              {q.city}
            </button>
          ))}
        </div>
      </div>

      {showInvalid && (
        <p className="mt-3 text-xs font-medium text-[#7D2B33]">
          Enter a valid 6-digit Indian PIN code (starting with 1–8).
        </p>
      )}

      {estimate ? (
        <div className="mt-5 border-t border-charcoal/10 pt-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-charcoal-muted">
                Studio Dispatch
              </p>
              <p className="mt-1 font-display text-2xl text-charcoal">
                {estimate.dispatchDays} days
              </p>
              <p className="text-xs text-charcoal-muted">Ships around {estimate.dispatchDateLabel}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-charcoal-muted">
                Courier Transit
              </p>
              <p className="mt-1 font-display text-2xl text-charcoal">
                {estimate.transitMinDays === estimate.transitMaxDays
                  ? `${estimate.transitMinDays} days`
                  : `${estimate.transitMinDays}–${estimate.transitMaxDays} days`}
              </p>
              <p className="text-xs text-charcoal-muted">{estimate.courierMode}</p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-rosegold-dark">
                Total Expected
              </p>
              <p className="mt-1 font-display text-2xl text-gold-dark">
                {estimate.totalMinDays === estimate.totalMaxDays
                  ? `${estimate.totalMinDays} days`
                  : `${estimate.totalMinDays}–${estimate.totalMaxDays} days`}
              </p>
              <p className="text-xs font-medium text-charcoal">
                Est. arrival {estimate.deliveryWindowLabel}
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs text-charcoal-muted">
            Zone for PIN {estimate.pincode}: <span className="font-semibold text-charcoal">{estimate.regionLabel}</span>
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-charcoal/10 pt-4 text-xs text-charcoal-muted">
          <span>Studio crafting &amp; dispatch: <strong className="text-charcoal">8 days</strong></span>
          <span>Courier transit: <strong className="text-charcoal">3–9 days</strong></span>
          <span>Typical delivery: <strong className="text-charcoal">11–17 days</strong></span>
        </div>
      )}
    </div>
  );
}
