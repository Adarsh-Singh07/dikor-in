"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import OrderTimeline from "@/components/OrderTimeline";
import { StatusPill, GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { api } from "@/lib/client";
import { whatsappOrderLink, DELIVERY_WINDOW_TEXT } from "@/lib/catalog";
import { startRazorpayCheckout, prefetchRazorpayCheckout } from "@/lib/razorpay-client";
import { inr, advanceAmount, balanceAmount, STATUS_LABELS, type Order, type OrderEvent, type OrderStatus } from "@/lib/types";

type SectionTab = "all" | "overview" | "video" | "photos" | "audit";

function Card({ children, className = "", id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <div id={id} className={`rounded-sm border border-charcoal/10 bg-white p-5 sm:p-6 md:p-8 ${className}`}>
      {children}
    </div>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-5 font-display text-2xl text-charcoal">{children}</h2>;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function getSlotLabel(index: number, total: number): string {
  if (total >= 4) {
    if (index === 0) return "Main Photo (Eye-Level Front)";
    if (index === 1) return "Left Side Profile";
    if (index === 2) return "Right Side Profile";
    if (index === 3) return "Tail View";
    return `Extra Angle #${index - 3}`;
  }
  return index === 0 ? "Main Recognition Photo" : `Reference Photo #${index + 1}`;
}

async function triggerFileDownload(url: string, filename: string) {
  if (!url) return;
  if (url.startsWith("data:")) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("Fetch blocked");
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  } catch {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
}

export default function OrderDetail({ id, backHref }: { id: string; backHref: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackingToken, setTrackingToken] = useState("");
  const [revNote, setRevNote] = useState("");
  const [showRev, setShowRev] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionTab>("all");
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  useEffect(() => {
    prefetchRazorpayCheckout();
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlToken = params.get("token") || "";
        if (urlToken && live) setTrackingToken(urlToken);
        if (params.get("payment") === "success" && live) {
          setNotice("Payment verified and recorded. Thank you.");
        }
        const qs = urlToken ? `?token=${encodeURIComponent(urlToken)}` : "";
        const d = await api(`/api/orders/${id}${qs}`);
        if (live) setOrder(d.order);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "Could not load order");
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [id]);

  const tokenQs = trackingToken ? `?token=${encodeURIComponent(trackingToken)}` : "";

  const act = async (fn: () => Promise<{ order: Order }>, doneMsg?: string) => {
    setBusy(true);
    setError("");
    try {
      const d = await fn();
      setOrder(d.order);
      if (doneMsg) setNotice(doneMsg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const handleInitiatePayment = async (type: "advance" | "balance") => {
    if (!order) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const amountInr = type === "advance" ? advanceAmount(order) : balanceAmount(order);
      const result = await startRazorpayCheckout({
        amountPaise: Math.round(amountInr * 100),
        currency: "INR",
        receipt: `${order.id}_${type}`,
        description: `DIKOR 3D Keepsake ${type === "advance" ? "75% Advance" : "25% Balance"} - ${order.title}`,
        orderId: order.id,
        paymentType: type,
        trackingToken: trackingToken || order.trackingToken,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      });

      if (result.status === "success") {
        if (result.order) {
          setOrder(result.order);
        } else {
          const refreshed = await api(`/api/orders/${id}${tokenQs}`);
          setOrder(refreshed.order);
        }
        setNotice(`Payment verified (${result.razorpay_payment_id}). Your order is updated.`);
      } else {
        setError(result.message);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment initiation failed");
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (url: string, filename: string, key: string) => {
    setDownloadingKey(key);
    try {
      await triggerFileDownload(url, filename);
    } finally {
      setDownloadingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-40 text-center text-charcoal-muted">
        Loading your keepsake...
      </div>
    );
  }
  if (error && !order) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-40 text-center">
        <p className="text-charcoal-muted">{error}</p>
        <Link
          href={backHref}
          className="mt-4 inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline"
        >
          Go back
        </Link>
      </div>
    );
  }
  if (!order) return null;

  const adv = advanceAmount(order);
  const bal = balanceAmount(order);
  const effectiveToken = trackingToken || order.trackingToken;
  const invoiceHref = `/invoice/${order.id}?token=${encodeURIComponent(effectiveToken)}`;
  const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
  const shareUrl = `${origin}/dashboard/orders/${order.id}?token=${encodeURIComponent(effectiveToken)}`;

  // Context-aware WhatsApp message
  let waLabel = "WhatsApp Studio Support";
  let waText = `Hi DIKOR, I have a question about Order #${order.id} (${order.title}). Link: ${shareUrl}`;
  if (order.totalPrice === 0) {
    waLabel = "Confirm Gifting Quote on WhatsApp";
    waText = `Hi DIKOR, I submitted custom Gifting Order #${order.id} (${order.title}). Please share the final quote and timeline. Link: ${shareUrl}`;
  } else if (order.status === "approval_shared") {
    waLabel = "Ask a Tweak on WhatsApp";
    waText = `Hi DIKOR, I am reviewing the 360-degree craft video for Order #${order.id} (${order.title}) and wanted to share a detail: ${shareUrl}`;
  } else if (order.status === "changes_requested") {
    waLabel = "Discuss Revision on WhatsApp";
    waText = `Hi DIKOR, following up on my tweak request for Order #${order.id} (${order.title}). Link: ${shareUrl}`;
  } else if (order.status === "shipped") {
    waLabel = "Courier Help on WhatsApp";
    waText = `Hi DIKOR, checking delivery status for shipped Order #${order.id} (${order.title}), AWB ${order.trackingNumber || "pending"}. Link: ${shareUrl}`;
  } else if (order.status === "delivered") {
    waLabel = "Confirm Delivery on WhatsApp";
    waText = `Hi DIKOR, my keepsake for Order #${order.id} (${order.title}) has arrived. Thank you!`;
  }
  const waUrl = whatsappOrderLink(waText);

  const showOverview = activeTab === "all" || activeTab === "overview";
  const showVideo = activeTab === "all" || activeTab === "video";
  const showPhotos = activeTab === "all" || activeTab === "photos";
  const showAudit = activeTab === "all" || activeTab === "audit";

  const hasVideoSection =
    Boolean(order.approvalVideoUrl) ||
    Boolean(order.proofVideoDeletedAt) ||
    ["approval_shared", "changes_requested", "approved", "balance_pending", "balance_paid", "shipped", "delivered"].includes(
      order.status
    );

  const sectionTabs: { key: SectionTab; label: string }[] = [
    { key: "all", label: "All Sections" },
    { key: "overview", label: "Overview & Payment" },
    { key: "video", label: "360° Proof Video" },
    { key: "photos", label: `Reference Photos (${order.photos?.length || 0})` },
    { key: "audit", label: `Audit Log (${order.events?.length || 0})` },
  ];

  const events = Array.isArray(order.events) ? [...order.events].reverse() : [];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center text-sm font-medium text-charcoal-muted hover:text-rosegold-dark"
          >
            Back to orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            {(order.advancePaid || order.balancePaid || ["shipped", "delivered"].includes(order.status)) && (
              <Link
                href={invoiceHref}
                target="_blank"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-gold-dark bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:bg-cream-dark"
              >
                Tax Invoice
              </Link>
            )}
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-emerald-700/30 bg-emerald-50 px-5 py-2 text-xs font-bold uppercase tracking-wider text-emerald-900 transition-colors hover:bg-emerald-100"
            >
              {waLabel}
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold-dark">
              {order.category} · #{order.id}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-charcoal md:text-5xl">
              {order.title}
            </h1>
            <p className="mt-1.5 text-xs text-charcoal-muted">
              Standard turnaround: {DELIVERY_WINDOW_TEXT} (8 days crafting in Jalandhar + courier transit)
            </p>
          </div>
          <StatusPill status={order.status} />
        </div>
      </Reveal>

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="min-h-[44px] px-2 text-xs font-semibold uppercase tracking-wider text-emerald-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="min-h-[44px] px-2 text-xs font-semibold uppercase tracking-wider text-red-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Guest claim notification banner */}
      {!order.userId && (
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-sm border border-charcoal/15 bg-cream-dark/70 p-4 text-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-charcoal">Viewing via Guest Tracking Link</p>
            <p className="text-charcoal-muted">
              Sign in with Email OTP or Google to save this keepsake to your DIKOR account dashboard.
            </p>
          </div>
          <Link
            href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${order.id}${tokenQs}`)}`}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-charcoal px-5 py-2 text-xs font-bold uppercase tracking-wider text-cream"
          >
            Save to Account
          </Link>
        </div>
      )}

      {/* Section Tabs */}
      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Order detail sections">
        {sectionTabs.map((t) => {
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex min-h-[44px] items-center rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                active
                  ? "border-charcoal bg-charcoal text-cream"
                  : "border-charcoal/15 bg-white text-charcoal-soft hover:border-rosegold"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Split Pricing & Payments */}
          {showOverview && (
            <Reveal>
              <Card>
                <CardTitle>Split Payment Breakdown</CardTitle>
                {order.totalPrice ? (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-sm bg-cream p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">Total Price</p>
                      <p className="mt-1 font-display text-3xl text-charcoal">{inr(order.totalPrice)}</p>
                      <p className="mt-1 text-xs font-semibold text-emerald-800">Insured Pan-India Delivery</p>
                    </div>
                    <div className="rounded-sm bg-cream p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">
                        {order.advancePct || 75}% Advance
                      </p>
                      <p className="mt-1 font-display text-3xl text-charcoal">{inr(adv)}</p>
                      <p className="mt-1 text-xs font-semibold">
                        {order.advancePaid ? (
                          <span className="text-emerald-800">Paid</span>
                        ) : (
                          "Due to begin PLA print"
                        )}
                      </p>
                    </div>
                    <div className="rounded-sm bg-cream p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">
                        {100 - (order.advancePct || 75)}% Balance
                      </p>
                      <p className="mt-1 font-display text-3xl text-charcoal">{inr(bal)}</p>
                      <p className="mt-1 text-xs font-semibold">
                        {order.balancePaid ? (
                          <span className="text-emerald-800">Paid</span>
                        ) : (
                          "Due only after video approval"
                        )}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-sm bg-cream-dark px-5 py-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-charcoal-soft">
                      Our studio is confirming your custom Gifting quote on WhatsApp.
                    </p>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-full bg-emerald-700 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-800"
                    >
                      Get Quote on WhatsApp
                    </a>
                  </div>
                )}

                {/* Pay Advance Button */}
                {!order.advancePaid && order.totalPrice >= 100 && adv >= 1 && order.status !== "cancelled" && (
                  <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-charcoal/10 pt-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-sm font-semibold text-charcoal">Step 1: Reserve Your Studio Slot</p>
                      <p className="text-xs text-charcoal-muted">
                        Pay {order.advancePct || 75}% advance to start 3D sculpting, PLA printing, and hand-painting.
                      </p>
                    </div>
                    <GoldButton disabled={busy} onClick={() => handleInitiatePayment("advance")}>
                      {busy ? "Connecting..." : `Pay 75% Advance (${inr(adv)})`}
                    </GoldButton>
                  </div>
                )}

                {/* Balance Clearance & Shipping */}
                {!order.balancePaid &&
                  order.advancePaid &&
                  order.totalPrice >= 100 &&
                  bal >= 1 &&
                  ["approved", "in_production", "balance_pending"].includes(order.status) && (
                    <div className="mt-6 flex flex-col items-start justify-between gap-3 border-t border-charcoal/10 pt-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-sm font-semibold text-charcoal">Step 2: Clear 25% Balance &amp; Ship</p>
                        <p className="text-xs text-charcoal-muted">
                          Your piece is approved. Clear the final 25% balance ({inr(bal)}) so we pack it in insured cushioned packaging and dispatch.
                        </p>
                      </div>
                      <GoldButton disabled={busy} onClick={() => handleInitiatePayment("balance")}>
                        {busy ? "Connecting..." : `Pay 25% Balance (${inr(bal)})`}
                      </GoldButton>
                    </div>
                  )}
              </Card>
            </Reveal>
          )}

          {/* 360° Video Proof & Approval */}
          {showVideo && (hasVideoSection || activeTab === "video") && (
            <Reveal>
              <Card id="proof-video" className="border border-gold/40">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <CardTitle>360° Craft Proof Video</CardTitle>
                  {order.approvalVideoUrl && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={downloadingKey === "proof-video"}
                        onClick={() =>
                          handleDownload(
                            order.approvalVideoUrl!,
                            `${order.id}-360-proof.mp4`,
                            "proof-video"
                          )
                        }
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-cream px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:border-charcoal"
                      >
                        {downloadingKey === "proof-video" ? "Preparing Download..." : "Download Video"}
                      </button>
                      <a
                        href={order.approvalVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-white px-4 py-2 text-xs font-semibold text-charcoal-soft hover:border-charcoal"
                      >
                        Open Link
                      </a>
                    </div>
                  )}
                </div>

                {/* Explicit 7-day post-delivery retention notice */}
                <div className="mb-4 rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
                  This proof video will be automatically removed 7 days after delivery. Please download it beforehand if needed.
                </div>

                {order.proofVideoDeletedAt ? (
                  <div className="rounded-sm border border-charcoal/15 bg-cream-dark p-6 text-center">
                    <p className="text-sm font-semibold text-charcoal">
                      360° proof video removed after 7-day post-delivery window
                    </p>
                    <p className="mt-1 text-xs text-charcoal-muted">
                      Automatically cleared on {formatDateTime(order.proofVideoDeletedAt)}. Your main recognition photo and tax invoice remain saved.
                    </p>
                  </div>
                ) : order.approvalVideoUrl ? (
                  <video
                    src={order.approvalVideoUrl}
                    controls
                    playsInline
                    className="aspect-video w-full rounded-sm bg-charcoal"
                  />
                ) : (
                  <div className="grid aspect-video w-full place-items-center rounded-sm bg-cream-dark">
                    <div className="p-6 text-center">
                      <p className="text-sm font-semibold text-charcoal">Approval video not shared yet</p>
                      <p className="mt-1 text-xs text-charcoal-muted">
                        Our artists will upload a 360-degree craft video here once painting finishes (usually around day 8).
                      </p>
                    </div>
                  </div>
                )}

                {order.studioNotes && (
                  <p className="mt-4 rounded-sm bg-cream/70 p-3.5 text-xs text-charcoal-soft">
                    <strong>Studio Note:</strong> {order.studioNotes}
                  </p>
                )}

                {order.status === "approval_shared" && (
                  <div className="mt-6 border-t border-charcoal/10 pt-5">
                    {!showRev ? (
                      <div className="flex flex-wrap gap-3">
                        <GoldButton
                          disabled={busy}
                          onClick={() =>
                            act(
                              () => api(`/api/orders/${id}/approve${tokenQs}`, { method: "POST" }),
                              "Craft Approved. You can now clear the 25% balance for shipping."
                            )
                          }
                        >
                          Approve Craft Finish
                        </GoldButton>
                        <GhostButton disabled={busy} onClick={() => setShowRev(true)}>
                          Request Tweaks
                        </GhostButton>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-emerald-700/30 bg-emerald-50 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-900 hover:bg-emerald-100"
                        >
                          Ask Tweak on WhatsApp
                        </a>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-sm bg-cream p-5">
                        <Field label="What should our artists tweak?">
                          <textarea
                            className={`${inputCls} min-h-24`}
                            value={revNote}
                            onChange={(e) => setRevNote(e.target.value)}
                            placeholder="e.g. make the ear shading slightly warmer or darken the patch near the left eye..."
                          />
                        </Field>
                        <div className="flex flex-wrap gap-3">
                          <GoldButton
                            disabled={busy}
                            onClick={() =>
                              act(
                                () =>
                                  api(`/api/orders/${id}/request-changes${tokenQs}`, {
                                    method: "POST",
                                    body: JSON.stringify({ note: revNote }),
                                  }),
                                "Revision request sent to our Jalandhar studio."
                              ).then(() => {
                                setShowRev(false);
                                setRevNote("");
                              })
                            }
                          >
                            Send Revision Request
                          </GoldButton>
                          <GhostButton type="button" onClick={() => setShowRev(false)}>
                            Cancel
                          </GhostButton>
                        </div>
                      </div>
                    )}
                    <p className="mt-2.5 text-xs text-charcoal-muted">
                      Paint adjustments are complimentary until you approve the 360° video.
                    </p>
                  </div>
                )}
              </Card>
            </Reveal>
          )}

          {/* Reference Photos & Personalised Name */}
          {showPhotos && (
            <Reveal>
              <Card id="reference-photos">
                <CardTitle>Reference Photos &amp; Craft Specs</CardTitle>

                {order.photosPurgedAt && (
                  <div className="mb-4 rounded-sm border border-charcoal/15 bg-cream-dark px-4 py-3 text-xs text-charcoal-soft">
                    30-day media retention cleanup ran on {formatDateTime(order.photosPurgedAt)}. Extra angle photos were removed while keeping your main recognition photo and invoice intact.
                  </div>
                )}

                {order.photos && order.photos.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {order.photos.map((p, i) => (
                      <div key={i} className="overflow-hidden rounded-sm border border-charcoal/15 bg-cream/40">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p}
                          alt={getSlotLabel(i, order.photos.length)}
                          className="aspect-square w-full object-cover"
                        />
                        <div className="flex items-center justify-between gap-2 p-3">
                          <span className="text-xs font-semibold text-charcoal">
                            {getSlotLabel(i, order.photos.length)}
                          </span>
                          <button
                            type="button"
                            disabled={downloadingKey === `photo-${i}`}
                            onClick={() =>
                              handleDownload(p, `${order.id}-photo-${i + 1}.jpg`, `photo-${i}`)
                            }
                            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal"
                          >
                            {downloadingKey === `photo-${i}` ? "Saving..." : "Download Photo"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-sm bg-cream p-4 text-xs text-charcoal-muted">
                    Photos shared directly on WhatsApp chat.
                  </p>
                )}

                {(order.tagText || order.subjectName) && (
                  <div className="mt-5 rounded-sm border border-gold/40 bg-cream-dark/50 p-4 text-xs">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                      Free Personalised Name Included
                    </span>
                    <span className="mt-1 block font-display text-lg font-bold text-charcoal">
                      &ldquo;{order.tagText || order.subjectName}&rdquo;
                    </span>
                  </div>
                )}

                {order.description && (
                  <p className="mt-4 text-sm leading-relaxed text-charcoal-soft">
                    <strong>Notes:</strong> {order.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  {[
                    order.size,
                    order.material || "PLA 3D Print + Hand-Painted Finish",
                    "Insured cushioned packaging (no wooden box, no plinth base)",
                    order.city && `Ships to ${order.city}`,
                  ]
                    .filter(Boolean)
                    .map((t) => (
                      <span
                        key={t as string}
                        className="rounded-full bg-cream-dark px-3.5 py-1.5 font-medium text-charcoal-soft"
                      >
                        {t}
                      </span>
                    ))}
                </div>
              </Card>
            </Reveal>
          )}

          {/* Tracking & Delivery Completed with Invoice */}
          {showOverview && ["shipped", "delivered"].includes(order.status) && (
            <Reveal>
              <Card className="border border-gold/40">
                <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                      {order.status === "delivered" ? "Delivered & Verified" : "Express Transit In Progress"}
                    </span>
                    <h3 className="mt-2 font-display text-2xl font-bold text-charcoal">
                      {order.status === "delivered" ? "Your Keepsake Has Arrived" : "On Its Way to Your Doorstep"}
                    </h3>
                    {order.trackingNumber && (
                      <p className="mt-1 text-xs text-charcoal-soft">
                        Carrier: <strong>{order.courierPartner || "BlueDart Express"}</strong> · AWB:{" "}
                        <strong>{order.trackingNumber}</strong>
                      </p>
                    )}
                    {order.deliveredAt && (
                      <p className="mt-1 text-xs text-charcoal-muted">
                        Delivered on {formatDateTime(order.deliveredAt)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href={invoiceHref}
                      target="_blank"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-cream transition-colors hover:bg-black"
                    >
                      View &amp; Print Tax Invoice
                    </Link>
                  </div>
                </div>
              </Card>
            </Reveal>
          )}

          {/* Live Event Audit Log */}
          {showAudit && (
            <Reveal>
              <Card id="audit-log">
                <CardTitle>Live Event Audit Log</CardTitle>
                {events.length === 0 ? (
                  <p className="text-xs text-charcoal-muted">No audit events recorded yet.</p>
                ) : (
                  <ol className="divide-y divide-charcoal/10">
                    {events.map((ev: OrderEvent, idx: number) => (
                      <li key={idx} className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-cream-dark px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-charcoal">
                              {STATUS_LABELS[ev.status as OrderStatus] || ev.status}
                            </span>
                            <span className="text-xs font-semibold text-charcoal-soft">
                              by {ev.by || "Studio"}
                            </span>
                          </div>
                          {ev.note && <p className="text-sm text-charcoal">{ev.note}</p>}
                        </div>
                        <time className="shrink-0 text-xs text-charcoal-muted">
                          {formatDateTime(ev.at)}
                        </time>
                      </li>
                    ))}
                  </ol>
                )}
              </Card>
            </Reveal>
          )}
        </div>

        {/* Timeline sidebar */}
        <div className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <Reveal delay={0.1}>
            <Card>
              <CardTitle>Craft Journey</CardTitle>
              <OrderTimeline status={order.status} />

              <div className="mt-6 space-y-2 border-t border-charcoal/10 pt-5 text-xs">
                <div className="flex justify-between">
                  <span className="text-charcoal-muted">75% Advance:</span>
                  <span className="font-bold">{order.advancePaid ? "Paid" : "Pending"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-charcoal-muted">25% Balance:</span>
                  <span className="font-bold">{order.balancePaid ? "Paid" : "Pending"}</span>
                </div>
                <div className="flex justify-between border-t border-charcoal/10 pt-2 font-bold text-charcoal">
                  <span>Total Crafting:</span>
                  <span>{order.totalPrice ? inr(order.totalPrice) : "Quoted on WhatsApp"}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-charcoal/10 pt-4">
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-emerald-700/30 bg-emerald-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-900 transition-colors hover:bg-emerald-100"
                >
                  {waLabel}
                </a>
              </div>
            </Card>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
