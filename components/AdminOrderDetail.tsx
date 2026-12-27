"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Reveal } from "@/components/Reveal";
import OrderTimeline from "@/components/OrderTimeline";
import { StatusPill, GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { api } from "@/lib/client";
import { inr, STATUS_LABELS, type Order, type OrderEvent, type OrderStatus } from "@/lib/types";



const NEXT: { from: OrderStatus[]; to: OrderStatus; label: string; note: string }[] = [
  {from:["photos_received","advance_pending"],to:"advance_paid",label:"Mark paid in full",note:"Payment confirmed"},
  { from: ["advance_paid"], to: "in_production", label: "Start PLA Print & Painting", note: "3D sculpting complete, PLA printing & hand-painting started" },
  { from: ["in_production","approval_shared","changes_requested","approved","balance_pending","balance_paid"], to: "shipped", label: "Dispatch & Mark Shipped", note: "Packed in insured cushioned packaging and handed over to courier" },
  { from: ["shipped"], to: "delivered", label: "Mark Delivered & Send Invoice", note: "Delivered to customer doorstep" },
];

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

function normalizePhoneForWa(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return digits.length === 10 ? `91${digits}` : digits;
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
    if (!res.ok) throw new Error("CORS blocked");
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

export default function AdminOrderDetail({ id }: { id: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Form fields
  const [price, setPrice] = useState("");
  const [timelineDays, setTimelineDays] = useState("14");
  const [record,setRecord]=useState<{reference:string;method:string;date:string}|null>(null);
  const [transaction,setTransaction]=useState({reference:"",date:"",method:""});

  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierPartner, setCourierPartner] = useState("");
  const [studioNotes, setStudioNotes] = useState("");
  const [payment, setPayment] = useState<{
    id: string;
    mode: string;
    status: string;
    amount: number;
    refundedPaise: number;
    refund?: { id?: string | null; status?: string; speed?: string; amountPaise?: number; arn?: string | null; createdAt?: string } | null;
  } | null>(null);
  const [confirmRefund, setConfirmRefund] = useState(false);
  const [refundReason, setRefundReason] = useState("");

  // Custom Email Form
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Inline Purge Confirm
  const [confirmPurge, setConfirmPurge] = useState(false);

  const syncFromOrder = (o: Order) => {
    setOrder(o);
    setPrice(o.totalPrice ? String(o.totalPrice) : "0");
    setTimelineDays(String(o.timelineDays || 14));
    setTransaction({reference:"",date:"",method:""});
    setTrackingNumber(o.trackingNumber || "");
    setCourierPartner(o.courierPartner || "");
    setStudioNotes(o.studioNotes || "");
    if (!emailSubject) {
      setEmailSubject(`Update on your DIKOR Order ${o.id} (${o.title})`);
    }
  };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await api(`/api/orders/${id}`);
        if (!live) return;
        syncFromOrder(d.order);
        if(d.transaction)setRecord(d.transaction);
        if(d.payment)setPayment(d.payment);
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : "Could not load order");
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const patch = async (body: Record<string, unknown>, okMsg?: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const d = await api(`/api/orders/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      syncFromOrder(d.order);
        if(d.transaction)setRecord(d.transaction);
      if (okMsg) setNotice(okMsg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const handlePurgeExtraPhotos = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${id}/purge-photos`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to purge extra photos.");
        return;
      }
      if (data.order) syncFromOrder(data.order);
      setConfirmPurge(false);
      setNotice(
        `Purged ${data.purgedCount ?? 0} extra photo(s). Main image preserved and customer notified.`
      );
    } catch {
      setError("Network error while purging photos.");
    } finally {
      setBusy(false);
    }
  };

  const handleSendCustomEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order?.customerEmail) {
      setError("Customer email is missing on this order.");
      return;
    }
    setSendingEmail(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: emailSubject, message: emailMessage }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to send email.");
        return;
      }
      if (data.order) syncFromOrder(data.order);
      setEmailMessage("");
      setNotice(`Custom email sent to ${order.customerEmail}.`);
    } catch {
      setError("Network error while sending custom email.");
    } finally {
      setSendingEmail(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-40 text-center text-charcoal-muted">
        Loading order details...
      </div>
    );
  }
  if (!order) {
    return (
      <div className="mx-auto max-w-5xl px-5 pb-28 pt-40 text-center">
        <p className="text-charcoal-muted">{error || "Order not found"}</p>
        <Link href="/dashboard" className="mt-4 inline-flex min-h-[44px] items-center text-rosegold-dark underline">
          Back to studio panel
        </Link>
      </div>
    );
  }


  const paid=order.advancePaid && (order.advancePct===100 || order.balancePaid);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
  const trackUrl = `${origin}/dashboard/orders/${order.id}?token=${order.trackingToken}`;

  const handleRefund = async () => {
    if (!order || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: refundReason.trim() || "Studio refund before printing" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Refund failed.");
        return;
      }
      if (data.order) syncFromOrder(data.order);
      if (data.payment) setPayment(data.payment);
      setConfirmRefund(false);
      setRefundReason("");
      setNotice(`Refund initiated (${data.refundId || "Razorpay"}) for ${inr(data.refundAmount || 0)}. Webhook will sync final status automatically.`);
    } catch {
      setError("Network error while initiating refund.");
    } finally {
      setBusy(false);
    }
  };

  // Tailored WhatsApp message based on current order status
  let waMessage = `Hi ${order.customerName}, update on your DIKOR 3D order ${order.id} (${order.title}): Current status is "${STATUS_LABELS[order.status] || order.status}". View live progress: ${trackUrl}`;
  if (!order.advancePaid && order.totalPrice > 0) {
    waMessage=`Hi ${order.customerName}, please pay ${inr(order.totalPrice)} for DIKOR order ${order.id} so we can start crafting. ${trackUrl}`;
  } else if (order.status === "shipped") {
    waMessage = `Hi ${order.customerName}, Order ${order.id} (${order.title}) has shipped${order.courierPartner?.trim() ? ` via ${order.courierPartner}` : ""}${order.trackingNumber?.trim() ? ` (AWB: ${order.trackingNumber})` : ""}. Track: ${trackUrl}`;
  }

  const waDigits = normalizePhoneForWa(order.customerPhone);
  const waUpdateUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  const events = Array.isArray(order.events) ? [...order.events].reverse() : [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 md:px-8 md:pb-28 md:pt-32">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center rounded-sm text-sm font-semibold text-charcoal-muted hover:text-rosegold-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            Back to Admin Center
          </Link>
          <div className="flex flex-wrap gap-2">
            <a
              href={waUpdateUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center rounded-sm bg-[#1D4E32] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
            >
              WhatsApp Customer
            </a>
            <Link
              href={`/invoice/${order.id}`}
              target="_blank"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-gold-dark bg-white px-5 py-2 text-xs font-bold text-charcoal transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
            >
              Tax Invoice
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-gold-dark">
              {order.category} · {order.id}
            </p>
            <h1 className="mt-1 break-words font-display text-3xl text-charcoal md:text-4xl">{order.title}</h1>
            <p className="mt-1 break-words text-xs text-charcoal-muted">
              Client: <strong>{order.customerName}</strong> ({order.customerPhone || order.customerEmail || "Guest"}) ·
              Placed via {order.source || "web"}
            </p>
          </div>
          <StatusPill status={order.status} />
        </div>
      </Reveal>

      {notice && (
        <div
          role="status"
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-semibold text-[#1D4E32]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs text-[#1D4E32] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-semibold text-[#7D2B33]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs text-[#7D2B33] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Itemized Order Breakdown (when order.items is present) */}
          {Array.isArray(order.items) && order.items.length > 0 && (
            <Reveal>
              <div className="border-t border-charcoal/20 pt-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl text-charcoal">
                    Items ({order.items.length})
                  </h2>
                  <span className="font-display text-xl text-gold-dark">
                    {order.totalPrice ? inr(order.totalPrice) : "WhatsApp Quote"}
                  </span>
                </div>
                <div className="space-y-3">
                  {order.items.map((it, idx) => (
                    <div
                      key={`${it.id || idx}-${idx}`}
                      className="flex flex-col gap-3 rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {it.imageUrl && (
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={it.imageUrl}
                              alt={it.title}
                              width={64}
                              height={64}
                              className="h-full w-full bg-[#F3ECE1] object-contain"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-rosegold-dark">
                            {it.category} · Qty {it.quantity}
                          </p>
                          <p className="break-words font-display text-lg font-bold text-charcoal">
                            {it.title}
                          </p>
                          <p className="text-xs text-charcoal-muted">{it.sizeLabel}</p>
                          {(it.tagText || it.subjectName) && (
                            <p className="mt-0.5 text-xs text-charcoal-soft">
                              Name / Text: <strong>&ldquo;{it.tagText || it.subjectName}&rdquo;</strong>
                            </p>
                          )}
                          {it.notes && (
                            <p className="mt-0.5 break-words text-xs text-charcoal-muted">
                              Notes: {it.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-left sm:text-right">
                        <p className="font-display text-lg font-bold text-charcoal">
                          {it.unitPrice > 0 ? inr(it.unitPrice * it.quantity) : "WhatsApp Quote"}
                        </p>
                        {it.unitPrice > 0 && it.quantity > 1 && (
                          <p className="text-[11px] text-charcoal-muted">
                            {inr(it.unitPrice)} each
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>
          )}

          {/* Reference Photos & Cleanup */}
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-charcoal">
                  Reference photos ({order.photos?.length || 0})
                </h2>
                {order.photos && order.photos.length > 1 && !order.photosPurgedAt && (
                  !confirmPurge ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmPurge(true)}
                      className="min-h-[44px] rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Notify Customer &amp; Purge Extra Photos (Keep Main Image)
                    </button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePurgeExtraPhotos}
                        className="min-h-[44px] rounded-sm bg-[#7D2B33] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#622026] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Confirm Purge &amp; Email Customer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPurge(false)}
                        className="min-h-[44px] rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal hover:border-charcoal"
                      >
                        Cancel
                      </button>
                    </div>
                  )
                )}
              </div>

              {order.photosPurgedAt && (
                <p className="mb-4 rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-4 py-2.5 text-xs font-medium text-[#6D5218]">
                  Extra photos purged on {formatDateTime(order.photosPurgedAt)}. Main recognition image retained.
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {order.photos && order.photos.length > 0 ? (
                  order.photos.map((p, i) => (
                    <div key={i} className="overflow-hidden rounded-sm border border-charcoal/15 bg-[#FAF7F2]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p}
                        alt={`Reference ${i + 1}`}
                        width={600}
                        height={600}
                        className="aspect-square w-full bg-[#F3ECE1] object-contain"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/10 bg-white p-3">
                        <span className="text-xs font-semibold text-charcoal">
                          {i === 0 ? "Main Recognition Image" : `Angle #${i + 1}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerFileDownload(p, `${order.id}-ref-${i + 1}.jpg`)}
                          className="min-h-[44px] rounded-sm border border-charcoal/20 bg-white px-4 py-1.5 text-xs font-bold text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Download
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="col-span-full rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-4 text-xs text-charcoal-muted">
                    No uploaded photos. Customer sharing photos on WhatsApp.
                  </p>
                )}
              </div>

              <div className="mt-4 space-y-1 rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-4 text-xs text-charcoal-soft">
                <p>
                  <strong>Name:</strong> &ldquo;{order.tagText || order.subjectName || "None specified"}&rdquo;
                </p>
                <p>
                  <strong>Scale &amp; Size:</strong> {order.size}
                </p>
                <p>
                  <strong>Craft Spec:</strong> {order.material || "PLA 3D Print + Hand-Painted Finish"}
                </p>
                <p>
                  <strong>Shipping City:</strong> {order.city || "Pan India"}
                </p>
                {order.description && (
                  <p className="break-words">
                    <strong>Customer Notes:</strong> {order.description}
                  </p>
                )}
              </div>
            </div>
          </Reveal>

          <section className="space-y-3 rounded-lg border p-5">
            <Field label="Studio notes"><textarea value={studioNotes} onChange={e=>setStudioNotes(e.target.value)} className={inputCls}/></Field>
            <GhostButton disabled={busy} onClick={()=>patch({studioNotes},"Notes saved.")}>Save notes</GhostButton>
          </section>
          {!paid && order.status !== "cancelled" && (
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-1 font-display text-2xl text-charcoal">
                Set quote price
              </h2>
              <p className="mb-4 text-xs text-charcoal-muted">
                Set the confirmed price for this custom order so the customer can pay online.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Total Price (INR)">
                  <input
                    type="number"
                    min={0}
                    className={`${inputCls} min-h-[44px]`}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </Field>
              </div>

              <GoldButton
                type="button"
                disabled={busy}
                className="mt-5"
                onClick={() =>
                  patch(
                    {
                      price: Number(price) || 0,
                      note: `Quote price set (Total: ${inr(Number(price) || 0)})`,
                    },
                    "Quote price saved."
                  )
                }
              >
                Save quote price ({price ? inr(Number(price) || 0) : "Quote"})
              </GoldButton>
            </div>
          </Reveal>
          )}

          {/* Shipping Details */}
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Shipping</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Courier Partner">
                  <input
                    className={`${inputCls} min-h-[44px]`}
                    value={courierPartner}
                    onChange={(e) => setCourierPartner(e.target.value)}
                    placeholder="Enter courier name"
                  />
                </Field>
                <Field label="Air Waybill (AWB) / Tracking Number">
                  <input
                    className={`${inputCls} min-h-[44px]`}
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="Enter tracking number"
                  />
                </Field>
              </div>
              <GhostButton
                type="button"
                disabled={busy}
                className="mt-4"
                onClick={() =>
                  patch(
                    {
                      trackingNumber,
                      courierPartner,
                      note: `Courier/AWB updated: ${courierPartner} (${trackingNumber || "pending"})`,
                    },
                    "Courier & AWB saved."
                  )
                }
              >
                Save Courier / AWB
              </GhostButton>
            </div>
          </Reveal>

          {/* Email customer */}
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-2 font-display text-2xl text-charcoal">Email customer</h2>
              <p className="mb-4 text-xs text-charcoal-muted">
                Recipient: <strong>{order.customerEmail || "No email on file"}</strong>
              </p>
              <form onSubmit={handleSendCustomEmail} className="space-y-4">
                <Field label="Subject">
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className={`${inputCls} min-h-[44px] text-xs`}
                    required
                  />
                </Field>
                <Field label="Message">
                  <textarea
                    rows={3}
                    value={emailMessage}
                    onChange={(e) => setEmailMessage(e.target.value)}
                    placeholder="Write a personal studio update or follow-up for the customer..."
                    className={`${inputCls} text-xs`}
                    required
                  />
                </Field>
                <GoldButton type="submit" disabled={sendingEmail || !order.customerEmail}>
                  {sendingEmail ? "Sending Email..." : "Send Custom Email"}
                </GoldButton>
              </form>
            </div>
          </Reveal>

          {/* Status Pipeline Step Advance */}
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Order status</h2>
              {record && <p className="mb-4 break-words text-sm">{["Manual payment",record.method,record.date,record.reference].filter(Boolean).join(" · ")}</p>}
              {!paid && order.status!=="cancelled" &&
                <fieldset className="grid gap-3 mb-4 sm:grid-cols-2">
                  <legend className="mb-3 text-sm">Manual payment details (optional)</legend>
                  {(["reference","date","method"] as const).map(key=>
                    <Field key={key} label={key==="reference"?"Transaction ID":key==="date"?"Transaction date":"Payment method"}>
                      <input type={key==="date"?"date":"text"} maxLength={80} className={inputCls} value={transaction[key]}
                        onChange={e=>setTransaction({...transaction,[key]:e.target.value})}/>
                    </Field>)}
                </fieldset>}
              <div className="flex flex-wrap gap-3">
                {NEXT.filter((n) => paid ? n.from.includes(order.status) && n.to!=="advance_paid" : n.to==="advance_paid" && order.status!=="cancelled").map((n) => {
                  const {label,note}=n;
                  return (
                    <GoldButton
                      key={n.to}
                      type="button"
                      disabled={busy || (n.to==="advance_paid" && (!order.totalPrice || order.totalPrice!==Number(price)))}
                      onClick={() => patch({ status: n.to, note,...(n.to==="advance_paid"?{transaction,expectedPrice:order.totalPrice}:{}) }, `Order updated to ${label}.`)}
                    >
                      {n.to==="advance_paid" ? "Confirm full payment of "+inr(order.totalPrice) : label}
                    </GoldButton>
                  );
                })}
                {NEXT.every((n) => !n.from.includes(order.status)) && (
                  <p className="text-sm text-charcoal-muted">
                    {order.status === "delivered"
                      ? "This order is delivered and complete."
                      : "Waiting on the next milestone or customer action."}
                  </p>
                )}
              </div>
            </div>
          </Reveal>

          {/* Audit Log */}
          <Reveal>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Order history</h2>
              {events.length === 0 ? (
                <p className="text-xs text-charcoal-muted">No events recorded yet.</p>
              ) : (
                <ol className="divide-y divide-charcoal/10">
                  {events.map((ev: OrderEvent, idx: number) => (
                    <li key={idx} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <span className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] px-2.5 py-0.5 text-xs font-semibold text-charcoal">
                          {STATUS_LABELS[ev.status as OrderStatus] || ev.status}
                        </span>
                        <span className="ml-2 text-xs font-semibold text-charcoal-soft">
                          by {ev.by || "admin"}
                        </span>
                        {ev.note && <p className="mt-1 text-xs text-charcoal">{ev.note}</p>}
                      </div>
                      <time className="text-xs text-charcoal-muted">{formatDateTime(ev.at)}</time>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Reveal>
        </div>

        {/* Sidebar Journey */}
        <div className="space-y-6 lg:sticky lg:top-28 lg:self-start">
          <Reveal delay={0.1}>
            <div className="border-t border-charcoal/20 pt-6">
              <h2 className="mb-5 font-display text-2xl text-charcoal">Progress</h2>
              <OrderTimeline status={order.status} />
              <div className="mt-6 space-y-2 border-t border-charcoal/10 pt-5 text-xs">
                <div className="flex justify-between">
                  <span className="text-charcoal-muted">Payment</span>
                  <span className="font-bold">
                    {payment?.status === "refunded"
                      ? "Refunded"
                      : payment?.status === "partial_refund"
                        ? "Partial refund"
                        : paid
                          ? "Paid"
                          : "Pending"}
                  </span>
                </div>
                {payment?.id && (
                  <div className="flex flex-col gap-0.5 pt-1">
                    <span className="text-charcoal-muted">Razorpay Payment ID</span>
                    <span className="break-all font-mono text-[11px] font-semibold text-charcoal">{payment.id}</span>
                  </div>
                )}
                {payment && payment.refundedPaise > 0 && (
                  <div className="space-y-1 rounded-md border border-[#7D2B33]/20 bg-[#FAEEEE] p-2.5 text-[#7D2B33]">
                    <div className="flex justify-between font-semibold">
                      <span>Refunded</span>
                      <span className="tabular-nums">{inr(payment.refundedPaise / 100)}</span>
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
                        : "Expected: 5-7 working days to source account."}
                    </p>
                  </div>
                )}
              </div>

              {Array.isArray(order.events) && order.events.some((ev) => /cancellation requested/i.test(ev.note || "")) && (
                <div className="mt-4 rounded-lg border border-[#9E7B34]/35 bg-[#FDF6E7] px-3 py-2 text-xs font-medium text-[#7A5410]">
                  Customer requested cancellation before printing.
                </div>
              )}

              {payment?.mode === "razorpay" && payment.id.startsWith("pay_") && payment.refundedPaise < Math.round(payment.amount * 100) && (
                <div className="mt-4 border-t border-charcoal/10 pt-4">
                  {["photos_received", "advance_pending", "advance_paid", "balance_pending", "balance_paid"].includes(order.status) ? (
                    !confirmRefund ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmRefund(true)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#7D2B33]/35 bg-[#FAEEEE] px-4 py-2 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] disabled:opacity-50"
                      >
                        Issue Razorpay Refund ({inr(payment.amount - payment.refundedPaise / 100)})
                      </button>
                    ) : (
                      <div className="space-y-2 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] p-3">
                        <p className="text-[11px] font-semibold text-[#7D2B33]">
                          Refund {inr(payment.amount - payment.refundedPaise / 100)} via Razorpay for {order.id}?
                        </p>
                        <input
                          type="text"
                          value={refundReason}
                          onChange={(e) => setRefundReason(e.target.value)}
                          placeholder="Reason (optional)"
                          className="w-full rounded-sm border border-[#7D2B33]/25 bg-white px-2.5 py-2 text-xs text-charcoal"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleRefund}
                            className="min-h-[44px] flex-1 rounded-sm bg-[#7D2B33] px-3 text-xs font-bold text-white hover:bg-[#622026] disabled:opacity-50"
                          >
                            {busy ? "Refunding..." : "Confirm Refund"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRefund(false)}
                            className="min-h-[44px] flex-1 rounded-sm border border-charcoal/20 bg-white px-3 text-xs font-bold text-charcoal"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <p className="text-[11px] text-charcoal-muted">
                      PLA printing has started. Refunds are disabled.
                    </p>
                  )}
                </div>
              )}
              <div className="mt-5 space-y-2 border-t border-charcoal/10 pt-4">
                <a
                  href={waUpdateUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-[#1D4E32] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
                >
                  WhatsApp Customer
                </a>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF]"
                  >
                    Delete Order
                  </button>
                ) : (
                  <div className="space-y-2 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] p-3">
                    <p className="text-[11px] font-semibold text-[#7D2B33]">
                      Permanently delete order {order.id}?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const res = await fetch(`/api/orders/${order.id}`, { method: "DELETE" });
                            if (!res.ok) throw new Error("Failed to delete order");
                            router.push("/dashboard");
                          } catch (err) {
                            setError(err instanceof Error ? err.message : "Could not delete order.");
                            setBusy(false);
                          }
                        }}
                        className="min-h-[44px] flex-1 rounded-sm bg-[#7D2B33] px-3 text-xs font-bold text-white hover:bg-[#622026] disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[44px] flex-1 rounded-sm border border-charcoal/20 bg-white px-3 text-xs font-bold text-charcoal"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
