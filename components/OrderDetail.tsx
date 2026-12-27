"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PhotoPicker from "./PhotoPicker";
import OrderTimeline from "./OrderTimeline";
import type { DraftPhotoItem } from "@/lib/draft-store";
import { StatusPill } from "@/components/ui";
import { useAuth, api } from "@/lib/client";
import { whatsappOrderLink } from "@/lib/catalog";
import { startRazorpayCheckout, prefetchRazorpayCheckout } from "@/lib/razorpay-client";
import { inr, STATUS_LABELS, type Order } from "@/lib/types";

interface PaymentInfo {
  id: string;
  mode: string;
  status: string;
  amount: number;
  refundedPaise: number;
  refund?: { id?: string | null; status?: string; speed?: string; amountPaise?: number; arn?: string | null; createdAt?: string } | null;
  createdAt?: string;
}

const PRE_PRINT_STATUSES = ["photos_received", "advance_pending", "advance_paid", "balance_pending", "balance_paid"];

export default function OrderDetail({ id, backHref }: { id: string; backHref: string }) {
  const { me } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackingToken, setTrackingToken] = useState("");
  const [busy, setBusy] = useState(false);

  const [photos, setPhotos] = useState<DraftPhotoItem[]>([]);
  const [showCancelForm, setShowCancelForm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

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
        const qs = urlToken ? `?token=${encodeURIComponent(urlToken)}` : "";
        const d = await api(`/api/orders/${id}${qs}`);
        if (!live) return;
        setOrder(d.order);
        if (d.payment) setPayment(d.payment);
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

  const handleInitiatePayment = async (type: "full") => {
    if (!order) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const amountInr = order.totalPrice;
      const result = await startRazorpayCheckout({
        amountPaise: Math.round(amountInr * 100),
        currency: "INR",
        receipt: `${order.id}_${type}`,
        description: `DIKOR 3D Keepsake payment - ${order.title}`,
        orderId: order.id,
        paymentType: type,
        trackingToken: trackingToken || order.trackingToken,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      });

      if (result.status === "success") {
        const refreshed = await api(`/api/orders/${id}${tokenQs}`);
        setOrder(refreshed.order);
        if (refreshed.payment) setPayment(refreshed.payment);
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

  const handleCancelOrder = async () => {
    if (!order || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackingToken: trackingToken || order.trackingToken,
          reason: cancelReason.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not process cancellation.");
        return;
      }
      if (data.order) setOrder(data.order);
      setShowCancelForm(false);
      setCancelReason("");
      if (data.mode === "cancelled") {
        setNotice("Your order has been cancelled.");
      } else if (data.mode === "requested") {
        setNotice("Cancellation request sent to the studio. We will review and confirm your refund.");
      } else if (data.mode === "already_requested") {
        setNotice("Your cancellation request is already with the studio.");
      }
    } catch {
      setError("Network error while contacting the studio.");
    } finally {
      setBusy(false);
    }
  };

  async function savePhotos() {
    if (!order || busy || !photos.length) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const data = await api(`/api/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          photos: [...order.photos, ...photos.map((p) => p.url)],
          photoKeys: [...(order.photoKeys || []), ...photos.map((p) => p.key || "")],
        }),
      });
      setOrder(data.order);
      setPhotos([]);
      setNotice("Photos saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save photos. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-36 text-center text-sm text-charcoal-soft">
        Loading your order...
      </div>
    );
  }
  if (error && !order) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-36 text-center">
        <p className="text-sm text-charcoal-soft">{error}</p>
        <Link
          href={backHref}
          className="mt-4 inline-flex min-h-11 items-center font-semibold text-rosegold-dark underline"
        >
          Go back
        </Link>
      </div>
    );
  }
  if (!order) return null;

  const open = !["cancelled", "delivered"].includes(order.status);
  const paid = order.advancePaid && (order.advancePct === 100 || order.balancePaid);
  const due = !paid && order.totalPrice > 0 ? order.totalPrice : 0;
  const limit = Math.max(0, 12 - (order.photos?.length || 0));
  const canCancelOrRequest = open && PRE_PRINT_STATUSES.includes(order.status);
  const cancellationRequested =
    Array.isArray(order.events) && order.events.some((ev) => /cancellation requested/i.test(ev.note || ""));
  const hasTracking = Boolean(order.trackingNumber?.trim() || order.courierPartner?.trim());
  const chat = whatsappOrderLink(`Hi DIKOR, I have a question about order ${order.id}.`);
  const invoiceHref = `/invoice/${id}?token=${encodeURIComponent(trackingToken || order.trackingToken)}`;
  const events = Array.isArray(order.events) ? [...order.events].reverse() : [];

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 pb-28 pt-24 text-sm text-charcoal sm:px-6 md:pt-28">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-charcoal-soft transition-colors hover:text-charcoal"
        >
          <span aria-hidden="true">&larr;</span>
          {me ? "My orders" : "Home"}
        </Link>
        <div className="flex flex-wrap gap-2">
          {paid && (
            <Link
              href={invoiceHref}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-charcoal/20 bg-white px-4 text-xs font-semibold text-charcoal transition-colors hover:border-charcoal"
            >
              View invoice
            </Link>
          )}
          <a
            href={chat}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#1D4E32] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#163C26]"
          >
            WhatsApp studio
          </a>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-medium text-[#1D4E32]"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-medium text-[#7D2B33]"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Column */}
        <div className="space-y-6 lg:col-span-2">
          {/* Order Header + Items */}
          <section className="rounded-xl border border-charcoal/10 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-medium text-charcoal-soft">{order.id}</span>
              <StatusPill status={order.status} />
            </div>

            <h1 className="mt-2 font-display text-3xl text-charcoal">{order.title}</h1>

            <div className="mt-5 space-y-3 border-t border-charcoal/10 pt-5">
              {order.items?.length ? (
                order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3.5 rounded-lg border border-charcoal/10 bg-[#FAF7F2] p-3"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md border border-charcoal/10 bg-[#F4EFEA]">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          width={56}
                          height={56}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-display text-lg text-charcoal-soft">
                          {item.title.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-charcoal">{item.title}</p>
                      <p className="text-xs text-charcoal-soft">
                        {item.sizeLabel} · Qty {item.quantity}
                        {item.subjectName ? ` · Name: ${item.subjectName}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums text-charcoal">
                      {item.unitPrice > 0 ? inr(item.unitPrice * item.quantity) : "Quote"}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-charcoal-soft">{order.size}</p>
              )}
            </div>

            {open && due > 0 && (
              <div className="mt-5 border-t border-charcoal/10 pt-5">
                <button
                  type="button"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-charcoal px-5 text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-50 sm:w-auto"
                  disabled={busy}
                  onClick={() => handleInitiatePayment("full")}
                >
                  {busy ? "Opening payment..." : `Pay ${inr(due)}`}
                </button>
              </div>
            )}
          </section>

          {/* Saved Reference Photos + Uploader */}
          <section className="rounded-xl border border-charcoal/10 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl text-charcoal">
                Reference photos{order.photos?.length ? ` (${order.photos.length})` : ""}
              </h2>
              {order.photosPurgedAt && (
                <span className="text-xs text-charcoal-soft">Extra photos removed after 30 days</span>
              )}
            </div>

            {order.photos && order.photos.length > 0 ? (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {order.photos.map((src, i) => (
                  <div
                    key={`${src}-${i}`}
                    className="overflow-hidden rounded-lg border border-charcoal/10 bg-[#FAF7F2]"
                  >
                    <a href={src} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Reference photo ${i + 1}`}
                        width={240}
                        height={240}
                        className="aspect-square w-full object-cover"
                      />
                    </a>
                    <div className="flex items-center justify-between gap-2 border-t border-charcoal/10 bg-white px-2.5 py-2 text-xs">
                      <span className="truncate font-medium text-charcoal-soft">
                        {i === 0 ? "Main photo" : `Photo ${i + 1}`}
                      </span>
                      <a
                        href={src}
                        download={`${order.id}-photo-${i + 1}.jpg`}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 font-semibold text-charcoal underline"
                      >
                        Open
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-charcoal-soft">
                No photos uploaded yet. You can upload them below or share them on WhatsApp.
              </p>
            )}

            {open && !order.photosPurgedAt && limit > 0 && (
              <div className="mt-5 border-t border-charcoal/10 pt-5">
                {me ? (
                  <div className="space-y-3">
                    <PhotoPicker
                      onChange={setPhotos}
                      photos={photos}
                      onBusy={setBusy}
                      disabled={busy}
                      limit={limit}
                    />
                    {photos.length > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={savePhotos}
                        className="inline-flex min-h-11 items-center justify-center rounded-lg bg-charcoal px-5 text-sm font-semibold text-white transition-colors hover:bg-black disabled:opacity-50"
                      >
                        Save photos
                      </button>
                    )}
                  </div>
                ) : (
                  <Link
                    className="inline-flex min-h-11 items-center font-semibold text-charcoal underline"
                    href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${id}${tokenQs}`)}`}
                  >
                    Sign in to add photos
                  </Link>
                )}
              </div>
            )}
          </section>

          {/* Collapsible Timeline History */}
          {events.length > 0 && (
            <details className="rounded-xl border border-charcoal/10 bg-white px-5 py-4 sm:px-6">
              <summary className="cursor-pointer font-semibold text-charcoal">
                Timeline updates ({events.length})
              </summary>
              <ol className="mt-4 divide-y divide-charcoal/10 text-xs">
                {events.map((ev, idx) => (
                  <li key={idx} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <span className="font-semibold text-charcoal">
                        {STATUS_LABELS[ev.status] || ev.status}
                      </span>
                      {ev.note && <p className="mt-0.5 text-charcoal-soft">{ev.note}</p>}
                    </div>
                    <time className="shrink-0 text-charcoal-soft">
                      {new Date(ev.at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </time>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </div>

        {/* Sidebar Column */}
        <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
          {/* Payment Summary */}
          <section className="rounded-xl border border-charcoal/10 bg-white p-5">
            <h2 className="font-display text-lg text-charcoal">Payment summary</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-charcoal-soft">Order total</dt>
                <dd className="font-semibold tabular-nums text-charcoal">
                  {order.totalPrice ? inr(order.totalPrice) : "Quote on WhatsApp"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-charcoal-soft">Status</dt>
                <dd className="font-semibold text-charcoal">
                  {payment?.status === "refunded"
                    ? "Refunded"
                    : payment?.status === "partial_refund"
                      ? "Partially refunded"
                      : paid
                        ? "Paid"
                        : order.status === "cancelled"
                          ? "Cancelled"
                          : order.totalPrice
                            ? "Payment due"
                            : "Awaiting quote"}
                </dd>
              </div>
              {payment?.id && (
                <div className="flex flex-col gap-0.5 border-t border-charcoal/10 pt-2">
                  <dt className="text-charcoal-soft">Payment ID</dt>
                  <dd className="break-all font-mono text-[11px] font-medium text-charcoal">{payment.id}</dd>
                </div>
              )}
              {payment && payment.refundedPaise > 0 && (
                <div className="space-y-1 rounded-md border border-[#7D2B33]/20 bg-[#FAEEEE] p-2.5 text-[#7D2B33]">
                  <div className="flex justify-between gap-2 font-semibold">
                    <dt>Refunded</dt>
                    <dd className="tabular-nums">{inr(payment.refundedPaise / 100)}</dd>
                  </div>
                  {payment.refund?.id && (
                    <p className="break-all font-mono text-[11px]">ID: {payment.refund.id}</p>
                  )}
                  {payment.refund?.status && (
                    <p className="text-[11px] capitalize">Status: {payment.refund.status}</p>
                  )}
                  {payment.refund?.arn && (
                    <p className="break-all font-mono text-[11px]">ARN/RRN: {payment.refund.arn}</p>
                  )}
                  <p className="text-[11px]">
                    {payment.refund?.speed === "optimum"
                      ? "Expected: Instant (usually within minutes)."
                      : "Expected: 5-7 working days to your source account."}
                  </p>
                </div>
              )}
            </dl>
          </section>

          {/* Shipping (only if added by studio) */}
          {hasTracking && (
            <section className="rounded-xl border border-charcoal/10 bg-white p-5">
              <h2 className="font-display text-lg text-charcoal">Tracking</h2>
              <dl className="mt-3 space-y-1.5 text-xs">
                {order.courierPartner?.trim() && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-charcoal-soft">Courier</dt>
                    <dd className="font-semibold text-charcoal">{order.courierPartner}</dd>
                  </div>
                )}
                {order.trackingNumber?.trim() && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-charcoal-soft">Tracking ID</dt>
                    <dd className="font-mono font-semibold text-charcoal">{order.trackingNumber}</dd>
                  </div>
                )}
              </dl>
            </section>
          )}

          {/* Progress */}
          <section className="rounded-xl border border-charcoal/10 bg-white p-5">
            <h2 className="mb-4 font-display text-lg text-charcoal">Progress</h2>
            <OrderTimeline status={order.status} />
          </section>

          {/* Cancellation */}
          {open && (
            <section className="rounded-xl border border-charcoal/10 bg-white p-5">
              <h2 className="font-display text-lg text-charcoal">Cancellation</h2>
              {!canCancelOrRequest ? (
                <p className="mt-2 text-xs text-charcoal-soft">
                  PLA printing has already started, so this order can no longer be cancelled.
                </p>
              ) : cancellationRequested && paid ? (
                <p className="mt-2 rounded-lg border border-[#9E7B34]/30 bg-[#FDF6E7] px-3 py-2 text-xs font-medium text-[#7A5410]">
                  Cancellation requested. Our studio is reviewing your request and refund.
                </p>
              ) : !showCancelForm ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-charcoal-soft">
                    {paid
                      ? "Printing has not started yet. You can request cancellation for a studio refund."
                      : "Payment has not been completed. You can cancel this order anytime."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowCancelForm(true)}
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 text-xs font-semibold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF]"
                  >
                    {paid ? "Request cancellation" : "Cancel order"}
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <label className="block text-xs text-charcoal-soft">
                    Reason (optional)
                    <textarea
                      rows={2}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Let us know why you want to cancel..."
                      className="mt-1 w-full rounded-lg border border-charcoal/20 bg-white px-3 py-2 text-xs text-charcoal"
                    />
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCancelOrder}
                      className="min-h-11 flex-1 rounded-lg bg-[#7D2B33] px-3 text-xs font-semibold text-white hover:bg-[#622026] disabled:opacity-50"
                    >
                      {busy ? "Submitting..." : paid ? "Send request" : "Confirm cancel"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelForm(false)}
                      className="min-h-11 flex-1 rounded-lg border border-charcoal/20 bg-white px-3 text-xs font-semibold text-charcoal"
                    >
                      Keep order
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
