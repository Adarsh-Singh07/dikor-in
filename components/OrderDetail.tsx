"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import OrderTimeline from "@/components/OrderTimeline";
import { StatusPill, GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { useAuth, api } from "@/lib/client";
import { whatsappOrderLink, DELIVERY_WINDOW_TEXT } from "@/lib/catalog";
import { startRazorpayCheckout, prefetchRazorpayCheckout } from "@/lib/razorpay-client";
import { inr, advanceAmount, balanceAmount, STATUS_LABELS, type Order, type OrderEvent, type OrderStatus } from "@/lib/types";

type SectionTab = "all" | "overview" | "video" | "photos" | "audit";

interface UploadedSlotPhoto {
  url: string;
  key: string;
}

const MAX_PHOTO_BYTES = 75 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const UPLOAD_SLOTS = [
  { key: "front", label: "1. Eye-Level Front", hint: "Straight-on face portrait" },
  { key: "leftSide", label: "2. Left Side", hint: "Full left body & ear set" },
  { key: "rightSide", label: "3. Right Side", hint: "Full right body & markings" },
  { key: "tail", label: "4. Tail View", hint: "Back angle & tail curl" },
] as const;

function normalizePhotoMime(file: File): string {
  const raw = (file.type || "").split(";")[0].trim().toLowerCase();
  if (raw === "image/jpg") return "image/jpeg";
  if (raw) return raw;
  const lower = (file.name || "").toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "";
}

async function uploadReferencePhotoFile(file: File): Promise<UploadedSlotPhoto> {
  const mime = normalizePhotoMime(file);
  if (!ALLOWED_PHOTO_TYPES.includes(mime)) {
    throw new Error("Unsupported format. Please select a JPG, PNG, WebP, or GIF image.");
  }
  if (file.size <= 0) {
    throw new Error("Selected photo file is empty.");
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("Photo exceeds the 75 MB maximum file size.");
  }

  let fallbackUrl = "/api/media/upload";
  try {
    const presignRes = await fetch("/api/media/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name || "reference.jpg",
        contentType: mime,
        sizeBytes: file.size,
        folder: "references",
      }),
    });
    const presignData = await presignRes.json().catch(() => ({}));
    if (typeof presignData.fallbackUrl === "string" && presignData.fallbackUrl) {
      fallbackUrl = presignData.fallbackUrl;
    }

    if (presignRes.ok && presignData.uploadUrl) {
      const finalUrl = presignData.publicUrl || presignData.url || "";
      const putRes = await fetch(presignData.uploadUrl, {
        method: presignData.method || "PUT",
        headers: {
          "Content-Type": mime,
          ...(presignData.headers || {}),
        },
        body: file,
      });

      if (putRes.ok && finalUrl) {
        return {
          url: finalUrl,
          key: typeof presignData.key === "string" ? presignData.key : "",
        };
      }
    }
  } catch {
    // Fall back to multipart upload below
  }

  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", "references");
  const fallbackRes = await fetch(fallbackUrl, {
    method: "POST",
    body: fd,
  });
  const fallbackData = await fallbackRes.json().catch(() => ({}));
  if (!fallbackRes.ok) {
    throw new Error(fallbackData.error || `Photo upload failed (${fallbackRes.status}).`);
  }
  const uploadedUrl = fallbackData.publicUrl || fallbackData.url || "";
  if (!uploadedUrl) {
    throw new Error("Upload finished without returning a photo URL.");
  }
  return {
    url: uploadedUrl,
    key: typeof fallbackData.key === "string" ? fallbackData.key : "",
  };
}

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
  const { me } = useAuth();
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

  // Post-login 4-angle reference photo uploader state
  const [slotPhotos, setSlotPhotos] = useState<(UploadedSlotPhoto | null)[]>([null, null, null, null]);
  const [slotUploading, setSlotUploading] = useState<Record<number, boolean>>({});
  const [savingPhotos, setSavingPhotos] = useState(false);
  const slotInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const syncOrderState = (nextOrder: Order) => {
    setOrder(nextOrder);
    const existingPhotos = Array.isArray(nextOrder.photos) ? nextOrder.photos : [];
    const existingKeys = Array.isArray(nextOrder.photoKeys) ? nextOrder.photoKeys : [];
    setSlotPhotos(
      [0, 1, 2, 3].map((idx) =>
        existingPhotos[idx] ? { url: existingPhotos[idx], key: existingKeys[idx] || "" } : null
      )
    );
  };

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
        if (live) syncOrderState(d.order);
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
      syncOrderState(d.order);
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
      const advPct = order.advancePct || 75;
      const balPct = Math.max(0, 100 - advPct);
      const payLabel =
        type === "advance"
          ? advPct === 100
            ? "Full Payment"
            : `${advPct}% Advance`
          : `${balPct}% Balance`;
      const result = await startRazorpayCheckout({
        amountPaise: Math.round(amountInr * 100),
        currency: "INR",
        receipt: `${order.id}_${type}`,
        description: `DIKOR 3D Keepsake ${payLabel} - ${order.title}`,
        orderId: order.id,
        paymentType: type,
        trackingToken: trackingToken || order.trackingToken,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      });

      if (result.status === "success") {
        if (result.order) {
          syncOrderState(result.order);
        } else {
          const refreshed = await api(`/api/orders/${id}${tokenQs}`);
          syncOrderState(refreshed.order);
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

  const handleSlotFileChange = async (slotIndex: number, file: File | null) => {
    if (!file) return;
    setSlotUploading((prev) => ({ ...prev, [slotIndex]: true }));
    setError("");
    setNotice("");
    try {
      const uploaded = await uploadReferencePhotoFile(file);
      setSlotPhotos((prev) => prev.map((item, idx) => (idx === slotIndex ? uploaded : item)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload reference photo.");
    } finally {
      setSlotUploading((prev) => ({ ...prev, [slotIndex]: false }));
    }
  };

  const handleSaveUploadedPhotos = async () => {
    if (!order) return;
    const ready = slotPhotos.filter((item): item is UploadedSlotPhoto => Boolean(item && item.url));
    if (ready.length === 0) {
      setError("Upload at least one reference photo before saving.");
      return;
    }
    const photos = ready.map((item) => item.url);
    const photoKeys = ready.map((item) => item.key).filter(Boolean);

    setSavingPhotos(true);
    setError("");
    setNotice("");
    try {
      const d = await api(`/api/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ photos, photoKeys }),
      });
      syncOrderState(d.order);
      setNotice(`Saved ${photos.length} reference photo(s) to Order #${order.id}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save uploaded photos.");
    } finally {
      setSavingPhotos(false);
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
          className="mt-4 inline-flex min-h-[44px] items-center font-semibold text-rosegold-dark underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
        >
          Go back
        </Link>
      </div>
    );
  }
  if (!order) return null;

  const adv = advanceAmount(order);
  const bal = balanceAmount(order);
  const advPct = order.advancePct || 75;
  const balPct = Math.max(0, 100 - advPct);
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

  const photoCount = order.photos?.length || 0;
  const anySlotUploading = Object.values(slotUploading).some(Boolean);
  const readySlotCount = slotPhotos.filter(Boolean).length;
  const canUploadMissingPhotos =
    me !== null && photoCount < 4 && !order.photosPurgedAt && order.status !== "cancelled";

  const sectionTabs: { key: SectionTab; label: string }[] = [
    { key: "all", label: "All Sections" },
    { key: "overview", label: "Overview & Payment" },
    { key: "video", label: "360° Proof Video" },
    { key: "photos", label: `Reference Photos (${photoCount})` },
    { key: "audit", label: `Audit Log (${order.events?.length || 0})` },
  ];

  const events = Array.isArray(order.events) ? [...order.events].reverse() : [];

  return (
    <div className="mx-auto max-w-6xl px-5 pb-28 pt-28 md:px-8 md:pt-32">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center rounded-sm text-sm font-medium text-charcoal-muted hover:text-rosegold-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
          >
            Back to orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            {(order.advancePaid || order.balancePaid || ["shipped", "delivered"].includes(order.status)) && (
              <Link
                href={invoiceHref}
                target="_blank"
                className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-gold-dark bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:bg-cream-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
              >
                Tax Invoice
              </Link>
            )}
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#1D4E32] transition-colors hover:bg-[#E1ECE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
            >
              {waLabel}
            </a>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold-dark">
              {order.category} · #{order.id}
            </p>
            <h1 className="mt-1 break-words font-display text-3xl font-bold text-charcoal md:text-5xl">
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
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-medium text-[#1D4E32]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs font-semibold uppercase tracking-wider text-[#1D4E32] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-center justify-between gap-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-medium text-[#7D2B33]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs font-semibold uppercase tracking-wider text-[#7D2B33] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Guest claim notification banner */}
      {!order.userId && (
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-4 text-xs sm:flex-row sm:items-center">
          <div>
            <p className="font-bold text-charcoal">Viewing via Guest Tracking Link</p>
            <p className="text-charcoal-muted">
              Sign in with Email OTP or Google to save this keepsake to your DIKOR account dashboard.
            </p>
          </div>
          <Link
            href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${order.id}${tokenQs}`)}`}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-sm bg-[#1C1917] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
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
              className={`inline-flex min-h-[44px] items-center rounded-sm border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 ${
                active
                  ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                  : "border-charcoal/15 bg-white text-charcoal-soft hover:border-rosegold-dark hover:text-charcoal"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Order Items & Payment Breakdown */}
          {showOverview && (
            <Reveal>
              <Card>
                {Array.isArray(order.items) && order.items.length > 0 && (
                  <div className="mb-6 border-b border-charcoal/10 pb-6">
                    <h2 className="mb-4 font-display text-2xl text-charcoal">
                      Order Items ({order.items.length})
                    </h2>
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
                              <p className="text-[11px] font-bold uppercase tracking-wider text-rosegold-dark">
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
                            <p className="font-display text-xl text-charcoal">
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
                )}

                <CardTitle>{balPct === 0 ? "Payment Breakdown" : "Split Payment Breakdown"}</CardTitle>
                {order.totalPrice ? (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">Total Price</p>
                      <p className="mt-1 font-display text-3xl text-charcoal">{inr(order.totalPrice)}</p>
                      <p className="mt-1 text-xs font-semibold text-[#1D4E32]">Insured Pan-India Delivery</p>
                    </div>
                    <div className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">
                        {balPct === 0 ? "100% Upfront" : `${advPct}% Advance`}
                      </p>
                      <p className="mt-1 font-display text-3xl text-charcoal">{inr(adv)}</p>
                      <p className="mt-1 text-xs font-semibold">
                        {order.advancePaid ? (
                          <span className="text-[#1D4E32]">Paid</span>
                        ) : (
                          <span className="text-[#6D5218]">
                            {balPct === 0 ? "Due to start crafting" : "Due to begin PLA print"}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-5">
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-charcoal-muted">
                        {balPct === 0 ? "Final Balance" : `${balPct}% Balance`}
                      </p>
                      <p className="mt-1 font-display text-3xl text-charcoal">
                        {balPct === 0 ? "₹0" : inr(bal)}
                      </p>
                      <p className="mt-1 text-xs font-semibold">
                        {balPct === 0 ? (
                          <span className="text-[#1D4E32]">Full payment upfront</span>
                        ) : order.balancePaid ? (
                          <span className="text-[#1D4E32]">Paid</span>
                        ) : (
                          <span className="text-charcoal-soft">Due only after video approval</span>
                        )}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-sm border border-charcoal/10 bg-[#FAF7F2] px-5 py-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-charcoal-soft">
                      Our studio is confirming your custom Gifting quote on WhatsApp.
                    </p>
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-sm bg-[#1D4E32] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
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
                        {balPct === 0
                          ? "Complete 100% upfront payment to begin 3D sculpting, PLA printing, and hand-painting."
                          : `Pay ${advPct}% advance to start 3D sculpting, PLA printing, and hand-painting.`}
                      </p>
                    </div>
                    <GoldButton disabled={busy} onClick={() => handleInitiatePayment("advance")}>
                      {busy
                        ? "Connecting..."
                        : balPct === 0
                          ? `Pay Full Amount (${inr(adv)})`
                          : `Pay ${advPct}% Advance (${inr(adv)})`}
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
                        <p className="text-sm font-semibold text-charcoal">
                          Step 2: Clear {balPct}% Balance &amp; Ship
                        </p>
                        <p className="text-xs text-charcoal-muted">
                          Your piece is approved. Clear the final {balPct}% balance ({inr(bal)}) so we pack it in insured cushioned packaging and dispatch.
                        </p>
                      </div>
                      <GoldButton disabled={busy} onClick={() => handleInitiatePayment("balance")}>
                        {busy ? "Connecting..." : `Pay ${balPct}% Balance (${inr(bal)})`}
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
                        className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {downloadingKey === "proof-video" ? "Preparing Download..." : "Download Video"}
                      </button>
                      <a
                        href={order.approvalVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-semibold text-charcoal-soft transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
                      >
                        Open Link
                      </a>
                    </div>
                  )}
                </div>

                {/* Explicit 7-day post-delivery retention notice */}
                <div className="mb-4 rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-4 py-3 text-xs font-medium text-[#6D5218]">
                  This proof video will be automatically removed 7 days after delivery. Please download it beforehand if needed.
                </div>

                {order.proofVideoDeletedAt ? (
                  <div className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-6 text-center">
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
                    className="aspect-video w-full rounded-sm bg-[#1C1917]"
                  />
                ) : (
                  <div className="grid aspect-video w-full place-items-center rounded-sm border border-charcoal/10 bg-[#FAF7F2]">
                    <div className="p-6 text-center">
                      <p className="text-sm font-semibold text-charcoal">Approval video not shared yet</p>
                      <p className="mt-1 text-xs text-charcoal-muted">
                        Our artists will upload a 360-degree craft video here once painting finishes (usually around day 8).
                      </p>
                    </div>
                  </div>
                )}

                {order.studioNotes && (
                  <p className="mt-4 rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-3.5 text-xs text-charcoal-soft">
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
                          className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1D4E32] transition-colors hover:bg-[#E1ECE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
                        >
                          Ask Tweak on WhatsApp
                        </a>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-5">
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
                  <div className="mb-4 rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-4 py-3 text-xs font-medium text-[#6D5218]">
                    30-day media retention cleanup ran on {formatDateTime(order.photosPurgedAt)}. Extra angle photos were removed while keeping your main recognition photo and invoice intact.
                  </div>
                )}

                {order.photos && order.photos.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {order.photos.map((p, i) => (
                      <div key={i} className="overflow-hidden rounded-sm border border-charcoal/15 bg-[#FAF7F2]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={p}
                          alt={getSlotLabel(i, order.photos.length)}
                          width={600}
                          height={600}
                          className="aspect-square w-full bg-[#F3ECE1] object-contain"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/10 bg-white p-3">
                          <span className="text-xs font-semibold text-charcoal">
                            {getSlotLabel(i, order.photos.length)}
                          </span>
                          <button
                            type="button"
                            disabled={downloadingKey === `photo-${i}`}
                            onClick={() =>
                              handleDownload(p, `${order.id}-photo-${i + 1}.jpg`, `photo-${i}`)
                            }
                            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {downloadingKey === `photo-${i}` ? "Saving..." : "Download Photo"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-4 text-xs text-charcoal-muted">
                    {canUploadMissingPhotos
                      ? "No reference photos saved yet. Upload up to 4 angles below or share on WhatsApp chat."
                      : "Photos shared directly on WhatsApp chat."}
                  </p>
                )}

                {/* Post-Login 4-Angle Reference Photo Uploader */}
                {canUploadMissingPhotos && (
                  <div className="mt-6 rounded-sm border border-[#C9A227]/45 bg-[#FAF7F2] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-charcoal/10 pb-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-charcoal">
                          {photoCount === 0
                            ? "Upload 4 Reference Photos"
                            : `Complete 4 Reference Angles (${photoCount}/4 saved)`}
                        </h3>
                        <p className="mt-1 text-xs text-charcoal-muted">
                          Add clear angles (JPG, PNG, WebP, or GIF up to 75 MB each) so our studio can sculpt every marking accurately.
                        </p>
                      </div>
                      <span className="rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6D5218]">
                        {readySlotCount}/4 Ready
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {UPLOAD_SLOTS.map((slot, idx) => {
                        const current = slotPhotos[idx];
                        const isUploading = Boolean(slotUploading[idx]);
                        const inputId = `ref-upload-${order.id}-${slot.key}`;
                        return (
                          <div
                            key={slot.key}
                            className="flex flex-col justify-between rounded-sm border border-charcoal/15 bg-white p-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-charcoal">{slot.label}</p>
                                <p className="text-[11px] text-charcoal-muted">{slot.hint}</p>
                              </div>
                              <span
                                className={`shrink-0 rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  current
                                    ? "border-[#1D4E32]/25 bg-[#EFF5F0] text-[#1D4E32]"
                                    : "border-[#C9A227]/45 bg-[#F9F3E4] text-[#6D5218]"
                                }`}
                              >
                                {current ? "Added" : "Optional"}
                              </span>
                            </div>

                            <div className="mt-3">
                              {current ? (
                                <div className="space-y-2">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={current.url}
                                    alt={slot.label}
                                    width={400}
                                    height={400}
                                    className="aspect-square w-full rounded-sm border border-charcoal/10 bg-[#F3ECE1] object-contain"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <button
                                      type="button"
                                      disabled={isUploading || savingPhotos}
                                      onClick={() => slotInputRefs.current[idx]?.click()}
                                      className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-charcoal/20 bg-white px-3 text-xs font-bold text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {isUploading ? "Uploading..." : "Replace"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isUploading || savingPhotos}
                                      onClick={() =>
                                        setSlotPhotos((prev) =>
                                          prev.map((item, i) => (i === idx ? null : item))
                                        )
                                      }
                                      className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-3 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isUploading || savingPhotos}
                                  onClick={() => slotInputRefs.current[idx]?.click()}
                                  className="flex min-h-[112px] w-full flex-col items-center justify-center rounded-sm border border-dashed border-[#9E7B34]/60 bg-[#FAF7F2] p-4 text-center transition-colors hover:border-charcoal hover:bg-[#F3ECE1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  <span className="text-xs font-bold uppercase tracking-wider text-charcoal">
                                    {isUploading ? "Uploading Photo..." : `Upload ${slot.label}`}
                                  </span>
                                  <span className="mt-1 text-[11px] text-charcoal-muted">
                                    Up to 75 MB (JPG, PNG, WebP)
                                  </span>
                                </button>
                              )}

                              <label htmlFor={inputId} className="sr-only">
                                Choose file for {slot.label}
                              </label>
                              <input
                                id={inputId}
                                ref={(el) => {
                                  slotInputRefs.current[idx] = el;
                                }}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  e.target.value = "";
                                  handleSlotFileChange(idx, f);
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-charcoal/10 pt-4">
                      <p className="text-xs text-charcoal-muted">
                        Photos upload directly to studio storage before saving to your order.
                      </p>
                      <GoldButton
                        type="button"
                        disabled={savingPhotos || anySlotUploading || readySlotCount === 0}
                        onClick={handleSaveUploadedPhotos}
                      >
                        {savingPhotos ? "Saving Photos..." : "Save Uploaded Photos"}
                      </GoldButton>
                    </div>
                  </div>
                )}

                {me === null && photoCount < 4 && !order.photosPurgedAt && (
                  <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-4 text-xs sm:flex-row sm:items-center">
                    <p className="text-charcoal-soft">
                      Want to upload remaining reference photos directly to this order? Sign in with your account first.
                    </p>
                    <Link
                      href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${order.id}${tokenQs}`)}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                    >
                      Sign In to Upload
                    </Link>
                  </div>
                )}

                {(order.tagText || order.subjectName) && (
                  <div className="mt-5 rounded-sm border border-gold/40 bg-[#FAF7F2] p-4 text-xs">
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
                    "Insured cushioned packaging",
                    order.city && `Ships to ${order.city}`,
                  ]
                    .filter(Boolean)
                    .map((t) => (
                      <span
                        key={t as string}
                        className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] px-3.5 py-1.5 font-medium text-charcoal-soft"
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
                    <span className="inline-block rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1D4E32]">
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
                      className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#1C1917] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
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
                            <span className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-charcoal">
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
                  <span className="text-charcoal-muted">
                    {balPct === 0 ? "100% Upfront:" : `${advPct}% Advance:`}
                  </span>
                  <span className="font-bold">{order.advancePaid ? "Paid" : "Pending"}</span>
                </div>
                {balPct > 0 && (
                  <div className="flex justify-between">
                    <span className="text-charcoal-muted">{balPct}% Balance:</span>
                    <span className="font-bold">{order.balancePaid ? "Paid" : "Pending"}</span>
                  </div>
                )}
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
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1D4E32] transition-colors hover:bg-[#E1ECE3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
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
