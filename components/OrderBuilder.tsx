"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, api, fileToDataURL } from "@/lib/client";
import { startRazorpayCheckout } from "@/lib/razorpay-client";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import { GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import {
  CATEGORIES,
  DELIVERY_WINDOW_TEXT,
  PRODUCT_SIZES,
  inr,
  splitFor,
  priceFor,
  whatsappOrderLink,
  catalogKeyToStoreCategory,
} from "@/lib/catalog";
import { estimateDeliveryByPincode } from "@/lib/pincode";

export interface BuilderSummary {
  category: string;
  size: string;
  price: string;
}

function PhotoDrop({
  photos,
  setPhotos,
  error,
  setError,
}: {
  photos: string[];
  setPhotos: (p: string[]) => void;
  error: string;
  setError: (e: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const add = async (files: FileList | File[] | null) => {
    if (!files) return;
    setError("");
    try {
      const list = Array.from(files)
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, 8 - photos.length);
      const urls = await Promise.all(list.map((f) => fileToDataURL(f, 10 * 1024 * 1024)));
      setPhotos([...photos, ...urls].slice(0, 8));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read photos");
    }
  };

  return (
    <div>
      <div
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        className={`flex min-h-[11rem] cursor-pointer flex-col items-center justify-center border-2 border-dashed p-6 text-center transition ${
          drag ? "border-rosegold bg-blush/50" : "border-gold/50 bg-cream/60 hover:border-rosegold"
        }`}
        role="button"
        tabIndex={0}
        aria-label="Upload reference photos"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") input.current?.click();
        }}
      >
        <p className="font-semibold text-charcoal">Drop your reference photos here</p>
        <p className="mt-1 text-sm text-charcoal-muted">or tap to browse JPG / PNG. 4–5 angles work best.</p>
        <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-charcoal/10 pt-4 text-xs text-charcoal-soft">
        <div>
          <p className="font-semibold text-charcoal">1. Front eye-level</p>
          <p className="mt-0.5 text-charcoal-muted">Shows eyes, nose &amp; face width</p>
        </div>
        <div>
          <p className="font-semibold text-charcoal">2. Side &amp; back</p>
          <p className="mt-0.5 text-charcoal-muted">Shows ear angle &amp; tail posture</p>
        </div>
        <div>
          <p className="font-semibold text-charcoal">3. Soft daylight</p>
          <p className="mt-0.5 text-charcoal-muted">Shows natural fur &amp; coat colours</p>
        </div>
      </div>

      {photos.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {photos.map((p, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt={`Reference photo ${i + 1}`} className="aspect-square w-full border border-charcoal/10 object-cover" />
              <button
                type="button"
                onClick={() => setPhotos(photos.filter((_, j) => j !== i))}
                className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-charcoal text-cream"
                aria-label={`Remove photo ${i + 1}`}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default function OrderBuilder({
  onConfig,
  compact = false,
}: {
  onConfig?: (s: BuilderSummary) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const { me, loading } = useAuth();

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState<"Dogs" | "Cats" | "Gifting">("Dogs");
  const [sizeId, setSizeId] = useState("dog-5");
  const [photos, setPhotos] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [tagText, setTagText] = useState("");
  const [ownerName, setOwnerName] = useState(me?.name || "");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState(me?.email || "");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmed, setOrderConfirmed] = useState<{ id: string; trackingToken: string } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("category");
    if (q === "Dogs" || q === "Cats" || q === "Gifting") {
      setCategory(q);
      setSizeId(q === "Dogs" ? "dog-5" : q === "Cats" ? "cat-5" : "");
    }
  }, []);

  useEffect(() => {
    if (!me) return;
    setOwnerName((prev) => prev || me.name || "");
    setOwnerEmail((prev) => prev || me.email || "");
  }, [me]);

  const isPetCategory = category === "Dogs" || category === "Cats";

  const price = useMemo(() => priceFor(category, sizeId), [category, sizeId]);
  const split = useMemo(() => (price ? splitFor(price) : null), [price]);
  const sizeLabel = useMemo(() => {
    if (!isPetCategory) return "Custom Gifting Quote";
    return PRODUCT_SIZES.find((s) => s.id === sizeId)?.label || "5-inch · Custom Keepsake";
  }, [isPetCategory, sizeId]);

  const sizeOptions = useMemo(() => {
    if (!isPetCategory) return [];
    return PRODUCT_SIZES.filter((s) => s.category === category);
  }, [category, isPetCategory]);

  const deliveryEta = useMemo(() => estimateDeliveryByPincode(pincode), [pincode]);

  const pushConfig = (c: string, s: string, p: string) => onConfig?.({ category: c, size: s, price: p });

  const handleCategorySelect = (key: "Dogs" | "Cats" | "Gifting") => {
    setCategory(key);
    const sid = key === "Dogs" ? "dog-5" : key === "Cats" ? "cat-5" : "";
    setSizeId(sid);
    const opt = PRODUCT_SIZES.find((s) => s.id === sid);
    pushConfig(
      key,
      opt ? opt.label : "Custom Gifting Quote",
      opt ? inr(opt.price) : "Confirmed on WhatsApp"
    );
  };

  const waSummary = () => {
    const locationLine = [city.trim(), pincode.trim()].filter(Boolean).join(" - ");
    const lines = [
      "Hi DIKOR! I'd like to place an order:",
      `• Category: ${category}`,
      `• Scale: ${sizeLabel}`,
      price
        ? me
          ? `• Total: ${inr(price)} (75% = ${inr(split!.advance)} advance now, ${inr(split!.balance)} before shipping)`
          : `• Total: ${inr(price)}`
        : "• Price: please confirm the custom gifting quote on WhatsApp",
      name ? `• Subject / Recipient: ${name}` : null,
      tagText ? `• Plaque text: ${tagText}` : null,
      locationLine ? `• Delivery city & PIN: ${locationLine}` : null,
      notes ? `• Notes: ${notes}` : null,
      `• Photos: ${photos.length || "4–5"} photos`,
    ].filter(Boolean);
    return lines.join("\n");
  };

  const canContinue = (n: number) => {
    if (n === 2) return isPetCategory ? !!sizeId : true;
    if (n === 3) return category === "Gifting" ? true : photos.length >= 1;
    if (n === 4) return name.trim().length > 0;
    return true;
  };

  const handleCreateOrder = async (payMethod: "razorpay" | "whatsapp") => {
    setError("");
    if (!ownerName.trim()) {
      setError("Please provide your name.");
      setStep(4);
      return;
    }
    if (!ownerPhone.trim() && !ownerEmail.trim()) {
      setError("Please provide at least a phone number or email address.");
      setStep(4);
      return;
    }

    setBusy(true);

    try {
      const cityLabel = [city.trim(), pincode.trim()].filter(Boolean).join(" ") || "Pan India";
      const payload = {
        title: `${name || category} ${category === "Dogs" ? "dog miniature" : category === "Cats" ? "cat miniature" : "custom gift"}`.trim().slice(0, 80),
        category: catalogKeyToStoreCategory(category),
        description: [tagText ? `Plaque: ${tagText}` : null, notes.trim() || null].filter(Boolean).join("\n"),
        photos,
        price: price ?? 0,
        size: sizeLabel,
        city: cityLabel,
        customerName: ownerName.trim(),
        customerPhone: ownerPhone.trim() || undefined,
        customerEmail: ownerEmail.trim() || undefined,
        subjectName: name.trim() || undefined,
        tagText: tagText.trim() || undefined,
        advancePct: 75,
      };

      const payloadBody = JSON.stringify(payload);
      if (payloadBody.length > 3_800_000) {
        setError("Total photo size exceeds the upload limit. Please keep 4–5 clear photos and remove extras.");
        return;
      }

      const res = await api<{ order: { id: string; trackingToken: string } }>("/api/orders", {
        method: "POST",
        body: payloadBody,
      });

      setOrderConfirmed(res.order);

      if (payMethod === "razorpay" && split) {
        const payResult = await startRazorpayCheckout({
          amountPaise: Math.round(split.advance * 100),
          currency: "INR",
          receipt: `${res.order.id}_advance`,
          description: `DIKOR 75% Advance - ${payload.title}`,
          orderId: res.order.id,
          paymentType: "advance",
          trackingToken: res.order.trackingToken,
          customerName: ownerName.trim(),
          customerEmail: ownerEmail.trim() || null,
          customerPhone: ownerPhone.trim() || null,
        });

        if (payResult.status === "success") {
          setPaymentSuccess(true);
          router.push(
            `/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}&payment=success`
          );
        } else {
          setError(payResult.message);
        }
      } else {
        const waMsg = `Hi DIKOR Atelier! Order #${res.order.id} (${category} · ${sizeLabel}).\nName on Plaque: ${tagText || name || "None"}\nCustomer: ${ownerName}\nPhone: ${ownerPhone}\nTracking: ${window.location.origin}/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}`;
        window.open(whatsappOrderLink(waMsg), "_blank");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setBusy(false);
    }
  };

  if (orderConfirmed) {
    return (
      <div className="border border-charcoal/15 bg-white p-8 text-center md:p-12">
        <span className="inline-block border border-emerald-700/30 bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
          Order Reserved
        </span>
        <h3 className="mt-3 font-display text-4xl text-charcoal">
          Order #{orderConfirmed.id} Created
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm text-charcoal-muted">
          {me
            ? price
              ? "Your custom keepsake is logged. Pay the 75% advance to reserve your sculpting slot."
              : "Your Gifting request is logged. Confirm your custom design & price with our studio on WhatsApp."
            : "Your custom keepsake is logged. Sign in with the same phone or email to track every stage."}
        </p>

        {error && (
          <p className="mx-auto mt-4 max-w-md border-l-2 border-charcoal bg-cream-dark px-4 py-3 text-sm text-charcoal">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {me && split && (
            <>
              <RazorpayCheckoutButton
                label={
                  paymentSuccess
                    ? "Payment Verified! Redirecting..."
                    : busy
                      ? "Opening Razorpay..."
                      : `Pay 75% Advance (${inr(split.advance)}) via Razorpay`
                }
                disabled={busy || paymentSuccess}
                amountPaise={Math.round(split.advance * 100)}
                currency="INR"
                receipt={`${orderConfirmed.id}_advance`}
                description={`DIKOR 75% Advance - #${orderConfirmed.id}`}
                orderId={orderConfirmed.id}
                paymentType="advance"
                trackingToken={orderConfirmed.trackingToken}
                customerName={ownerName.trim()}
                customerEmail={ownerEmail.trim() || null}
                customerPhone={ownerPhone.trim() || null}
                onStart={() => setError("")}
                onSuccess={() => {
                  setError("");
                  setPaymentSuccess(true);
                  router.push(
                    `/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}&payment=success`
                  );
                }}
                onCancel={(msg) => setError(msg)}
                onError={(msg) => setError(msg)}
              />
              <Link
                href={`/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}`}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
              >
                View Order
              </Link>
            </>
          )}
          {!me && (
            <Link href="/auth">
              <GoldButton>Sign in to track</GoldButton>
            </Link>
          )}
          <a
            href={whatsappOrderLink(`Hi DIKOR! Order #${orderConfirmed.id} is placed (${category} · ${sizeLabel}).`)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
          >
            Chat on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <div id="order-builder" className={`border border-charcoal/15 bg-white ${compact ? "p-5" : "p-6 md:p-10"}`}>
      {/* Numbered steps */}
      <ol className="mb-8 flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.14em] sm:gap-2 sm:text-xs">
        {["Category", "Scale", "Photos", "Details", "Confirm"].map((label, i) => {
          const n = i + 1;
          const done = n < step;
          const cur = n === step;
          return (
            <li key={label} className="flex flex-1 items-center gap-1.5 sm:gap-2">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs ${
                  done
                    ? "border-gold bg-gold text-charcoal"
                    : cur
                      ? "border-charcoal bg-charcoal text-cream"
                      : "border-charcoal/20 bg-cream text-charcoal-muted"
                }`}
              >
                {done ? "✓" : n}
              </span>
              <span className={`whitespace-nowrap ${cur ? "text-charcoal" : "hidden text-charcoal-muted sm:inline"}`}>
                {label}
              </span>
              {n < 5 && <span className="h-px flex-1 bg-charcoal/10" />}
            </li>
          );
        })}
      </ol>

      {error && <p className="mb-4 border-l-2 border-charcoal bg-cream-dark px-4 py-3 text-sm text-charcoal">{error}</p>}

      {/* STEP 1 — Category (Dogs, Cats, Gifting) */}
      {step === 1 && (
        <div>
          <h3 className="font-display text-3xl text-charcoal">Choose what we craft</h3>
          <div className="mt-5 space-y-3">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => handleCategorySelect(c.key)}
                className={`flex min-h-[76px] w-full items-center gap-4 border-2 p-3 text-left transition ${
                  category === c.key
                    ? "border-charcoal bg-cream"
                    : "border-charcoal/10 bg-cream/40 hover:border-charcoal/40"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.image} alt={c.key} className="h-16 w-16 shrink-0 object-cover sm:h-20 sm:w-20" loading="lazy" />
                <span className="flex-1">
                  <span className="block font-semibold text-charcoal">{c.key}</span>
                  <span className="block text-sm text-charcoal-muted">{c.tagline}</span>
                </span>
                <span className="text-right text-sm font-bold text-gold-dark">
                  {c.priceConfirmed ? "5\" ₹2,600 · 6\" ₹3,300" : <span className="text-xs font-semibold text-charcoal-muted">Price on WhatsApp</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <GoldButton onClick={() => setStep(2)}>Continue</GoldButton>
          </div>
        </div>
      )}

      {/* STEP 2 — Scale (Fixed 5" ₹2,600 or 6" ₹3,300 for Dogs/Cats; WhatsApp quote for Gifting) */}
      {step === 2 && (
        <div>
          <h3 className="font-display text-3xl text-charcoal">
            {isPetCategory ? "Pick a fixed scale" : "Custom Gifting sizing"}
          </h3>
          <p className="mt-1 text-sm text-charcoal-muted">
            Engraved brass plaque and insured pan-India courier included. Delivery in {DELIVERY_WINDOW_TEXT}.
          </p>
          <div className="mt-5 space-y-3">
            {isPetCategory ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {sizeOptions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSizeId(s.id);
                      pushConfig(category, s.label, inr(s.price));
                    }}
                    className={`flex min-h-[44px] flex-col justify-between border-2 p-5 text-left transition ${
                      sizeId === s.id
                        ? "border-charcoal bg-cream"
                        : "border-charcoal/10 bg-cream/40 hover:border-charcoal/40"
                    }`}
                  >
                    <div className="flex w-full items-baseline justify-between gap-2">
                      <span className="font-display text-2xl text-charcoal">{s.shortLabel}</span>
                      <span className="font-display text-2xl text-gold-dark">{inr(s.price)}</span>
                    </div>
                    {/* Visual proportion bar */}
                    <div className="my-3 flex items-center gap-2">
                      <div className={`h-2 bg-charcoal ${s.sizeInches === 5 ? "w-20" : "w-28"}`} />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                        {s.sizeInches} in height
                      </span>
                    </div>
                    <span className="text-xs leading-relaxed text-charcoal-muted">{s.detail}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="border-2 border-charcoal bg-cream px-5 py-5">
                <p className="font-semibold text-charcoal">Custom Gifting Quote</p>
                <p className="mt-1 text-sm text-charcoal-muted">
                  Tell us what you have in mind next — we confirm the exact dimensions and price with you personally on WhatsApp before you pay anything.
                </p>
              </div>
            )}
          </div>
          <div className="mt-6 flex justify-between">
            <GhostButton onClick={() => setStep(1)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(2)} onClick={() => setStep(3)}>
              Continue
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 3 — Photos */}
      {step === 3 && (
        <div>
          <h3 className="font-display text-3xl text-charcoal">
            {category === "Gifting" ? "Share inspiration or sketches (optional)" : "Share 4–5 clear photos"}
          </h3>
          <p className="mt-1 text-sm text-charcoal-muted">
            {category === "Gifting"
              ? "Add reference photos if you have any, or skip directly to your gift note."
              : "Clear photos determine the likeness — face front, side posture, and coat markings."}
          </p>
          <div className="mt-5">
            <PhotoDrop photos={photos} setPhotos={setPhotos} error={error} setError={setError} />
          </div>
          <div className="mt-6 flex justify-between">
            <GhostButton onClick={() => setStep(2)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(3)} onClick={() => setStep(4)}>
              Continue
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 4 — Details & PIN-code Arrival Estimator */}
      {step === 4 && (
        <div className="space-y-5">
          <h3 className="font-display text-3xl text-charcoal">Keepsake &amp; delivery details</h3>
          <Field label={category === "Gifting" ? "Gift / Occasion Name *" : "Pet Name *"}>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={category === "Gifting" ? "e.g. Anniversary Name Sign" : "e.g. Bruno"}
              maxLength={60}
            />
          </Field>
          <Field label="Brass Plaque Text" hint="Engraved on the base — leave blank if you prefer no plaque.">
            <input
              className={inputCls}
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              placeholder="e.g. Bruno · Forever Loved"
              maxLength={40}
            />
          </Field>
          <Field label="Your Full Name *">
            <input
              className={inputCls}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              maxLength={80}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="WhatsApp / Phone *">
              <input
                className={inputCls}
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                maxLength={20}
              />
            </Field>
            <Field label="Email Address">
              <input
                className={inputCls}
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="e.g. rahul@example.com"
                maxLength={80}
              />
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Delivery City">
              <input
                className={inputCls}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Mumbai"
                maxLength={50}
              />
            </Field>
            <Field label="6-Digit PIN Code" hint="Used to estimate exact courier arrival time.">
              <input
                className={inputCls}
                inputMode="numeric"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="e.g. 400001"
                maxLength={6}
              />
            </Field>
          </div>

          {deliveryEta && (
            <div className="border border-charcoal/15 bg-cream/70 p-4 text-xs">
              <p className="font-bold uppercase tracking-[0.14em] text-gold-dark">
                Estimated Delivery for PIN {deliveryEta.pincode}
              </p>
              <p className="mt-1 text-charcoal">
                <strong>{deliveryEta.totalMinDays}–{deliveryEta.totalMaxDays} days total</strong> ({deliveryEta.dispatchDays} days studio dispatch + {deliveryEta.transitMinDays}–{deliveryEta.transitMaxDays} days courier to {deliveryEta.regionLabel}). Expected window: <strong>{deliveryEta.deliveryWindowLabel}</strong>.
              </p>
            </div>
          )}

          <Field label="Studio Notes (markings, collar, custom instructions)">
            <textarea
              className={`${inputCls} min-h-24`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. white chest patch, sitting pose, red collar"
              maxLength={1000}
            />
          </Field>
          <div className="flex justify-between pt-1">
            <GhostButton onClick={() => setStep(3)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(4)} onClick={() => setStep(5)}>
              Review &amp; Reserve
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 5 — Review & Confirm */}
      {step === 5 && (
        <div>
          <h3 className="font-display text-3xl text-charcoal">Review &amp; confirm</h3>
          <div className="mt-5 space-y-3 border border-charcoal/15 bg-cream/60 p-5 text-sm">
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Item</span>
              <span className="text-right font-semibold text-charcoal">
                {category} · {sizeLabel}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Subject</span>
              <span className="text-right font-semibold text-charcoal">
                {name}
                {tagText ? `, plaque: “${tagText}”` : ""}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Photos</span>
              <span className="font-semibold text-charcoal">{photos.length} uploaded</span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Expected delivery</span>
              <span className="text-right font-semibold text-charcoal">
                {deliveryEta
                  ? `${deliveryEta.totalMinDays}–${deliveryEta.totalMaxDays} days (${deliveryEta.deliveryWindowLabel})`
                  : DELIVERY_WINDOW_TEXT}
              </span>
            </p>
            <div className="border-t border-charcoal/10 pt-3">
              {price ? (
                <>
                  <p className="flex justify-between text-base">
                    <span className="font-semibold text-charcoal">Total</span>
                    <span className="font-display text-2xl text-charcoal">{inr(price)}</span>
                  </p>
                  {loading ? (
                    <p className="mt-1 text-xs text-charcoal-muted">Checking account status…</p>
                  ) : me && split ? (
                    <>
                      <p className="mt-2 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold-dark">
                        Pay {inr(split.advance)} now (75% advance), {inr(split.balance)} after 360° video approval
                      </p>
                      <p className="mt-2 text-xs text-charcoal-muted">
                        Brass plaque, insured courier, and video sign-off included.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 bg-cream-dark px-3 py-2 text-xs font-semibold text-charcoal-soft">
                      Sign in to pay online via Razorpay, or send directly on WhatsApp.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-charcoal-muted">
                  Custom Gifting price is confirmed directly with you on WhatsApp — zero payment until you confirm your design.
                </p>
              )}
            </div>
          </div>

          {price ? (
            loading ? (
              <p className="mt-5 text-sm text-charcoal-muted">Checking account status…</p>
            ) : me ? (
              <div className="mt-6 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <GoldButton disabled={busy} className="flex-1" onClick={() => handleCreateOrder("razorpay")}>
                    {busy ? "Reserving..." : `Pay 75% Advance (${inr(split!.advance)}) via Razorpay`}
                  </GoldButton>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="min-h-[44px] rounded-full border border-charcoal/25 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rosegold-dark"
                  >
                    Order via WhatsApp
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 border border-charcoal/15 bg-cream p-5 text-center">
                <p className="text-sm text-charcoal">
                  <strong>Sign in</strong> to pay via Razorpay and track live progress in your dashboard.
                </p>
                <div className="mt-4 flex flex-col justify-center gap-3 sm:flex-row">
                  <Link href="/auth">
                    <GoldButton>Sign in to pay</GoldButton>
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="min-h-[44px] rounded-full border border-charcoal/25 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
                  >
                    Send on WhatsApp as Guest
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="mt-6">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleCreateOrder("whatsapp")}
                className="w-full min-h-[44px] rounded-full bg-charcoal px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black disabled:opacity-50"
              >
                {busy ? "Creating quote request..." : "Save & Confirm on WhatsApp"}
              </button>
              <a
                href={whatsappOrderLink(waSummary())}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block text-center text-xs font-semibold text-rosegold-dark underline"
              >
                Or open WhatsApp directly with pre-filled summary
              </a>
            </div>
          )}

          <div className="mt-4 text-center">
            <button type="button" onClick={() => setStep(4)} className="text-sm text-charcoal-muted underline">
              Edit details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
