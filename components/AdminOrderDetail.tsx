"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Reveal } from "@/components/Reveal";
import OrderTimeline from "@/components/OrderTimeline";
import { StatusPill, GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { api } from "@/lib/client";
import { inr, STATUS_LABELS, type Order, type OrderEvent, type OrderStatus } from "@/lib/types";

const MAX_VIDEO_BYTES = 75 * 1024 * 1024; // 75 MB

const NEXT: { from: OrderStatus[]; to: OrderStatus; label: string; note: string }[] = [
  { from: ["photos_received", "advance_pending"], to: "advance_paid", label: "Mark Advance Paid (75%)", note: "Advance payment confirmed" },
  { from: ["advance_paid"], to: "in_production", label: "Start PLA Print & Painting", note: "3D sculpting complete, PLA printing & hand-painting started" },
  { from: ["in_production", "changes_requested"], to: "approval_shared", label: "Share Craft Video Proof", note: "360-degree approval video shared for review" },
  { from: ["approval_shared", "changes_requested"], to: "approved", label: "Mark Approved by Client", note: "Customer approved craft finish" },
  { from: ["approved", "balance_pending"], to: "balance_paid", label: "Mark Balance Paid (25%)", note: "Final 25% balance payment confirmed" },
  { from: ["balance_paid"], to: "shipped", label: "Dispatch & Mark Shipped", note: "Packed in insured cushioned packaging and handed over to courier" },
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
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Form fields
  const [price, setPrice] = useState("");
  const [advancePct, setAdvancePct] = useState("75");
  const [timelineDays, setTimelineDays] = useState("14");
  const [advancePaid, setAdvancePaid] = useState(false);
  const [balancePaid, setBalancePaid] = useState(false);

  const [trackingNumber, setTrackingNumber] = useState("");
  const [courierPartner, setCourierPartner] = useState("BlueDart Express");
  const [videoLinkInput, setVideoLinkInput] = useState("");
  const [studioNotes, setStudioNotes] = useState("");

  // Custom Email Form
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Inline Purge Confirm
  const [confirmPurge, setConfirmPurge] = useState(false);

  const syncFromOrder = (o: Order) => {
    setOrder(o);
    setPrice(o.totalPrice ? String(o.totalPrice) : "0");
    setAdvancePct(String(o.advancePct || 75));
    setTimelineDays(String(o.timelineDays || 14));
    setAdvancePaid(Boolean(o.advancePaid));
    setBalancePaid(Boolean(o.balancePaid));
    setTrackingNumber(o.trackingNumber || "");
    setCourierPartner(o.courierPartner || "BlueDart Express");
    setVideoLinkInput(o.approvalVideoUrl || "");
    setStudioNotes(o.studioNotes || "");
    if (!emailSubject) {
      setEmailSubject(`Update on your DIKOR Order #${o.id} (${o.title})`);
    }
  };

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await api(`/api/orders/${id}`);
        if (!live) return;
        syncFromOrder(d.order);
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
      if (okMsg) setNotice(okMsg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const onVideoFile = async (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_VIDEO_BYTES) {
      setError("Video file exceeds the 75 MB limit. Please compress or paste a public shareable link.");
      return;
    }
    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
    const mime = file.type || "video/mp4";
    if (!allowedTypes.includes(mime)) {
      setError("Supported video formats are MP4, WebM, and MOV (QuickTime).");
      return;
    }

    setUploadingVideo(true);
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const presignRes = await fetch("/api/media/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          contentType: mime,
          sizeBytes: file.size,
          folder: "proof-videos",
        }),
      });
      const presignData = await presignRes.json().catch(() => ({}));
      if (!presignRes.ok) {
        throw new Error(presignData.error || "Could not prepare video upload.");
      }

      let finalUrl = presignData.publicUrl || presignData.url || "";
      let finalKey = presignData.key || "";
      let finalProvider = presignData.provider || "";

      if (presignData.uploadUrl) {
        const putRes = await fetch(presignData.uploadUrl, {
          method: presignData.method || "PUT",
          headers: {
            "Content-Type": mime,
            ...(presignData.headers || {}),
          },
          body: file,
        });

        if (!putRes.ok) {
          if (file.size <= 4.5 * 1024 * 1024) {
            const fd = new FormData();
            fd.append("file", file);
            fd.append("folder", "proof-videos");
            const fallbackRes = await fetch(presignData.fallbackUrl || "/api/media/upload", {
              method: "POST",
              body: fd,
            });
            const fallbackData = await fallbackRes.json().catch(() => ({}));
            if (!fallbackRes.ok) {
              throw new Error(fallbackData.error || `Upload failed (${fallbackRes.status})`);
            }
            finalUrl = fallbackData.publicUrl || fallbackData.url;
            finalKey = fallbackData.key;
            finalProvider = fallbackData.provider;
          } else {
            throw new Error(`Direct upload failed (${putRes.status}). Try pasting a shareable video link.`);
          }
        }
      } else {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("folder", "proof-videos");
        const directRes = await fetch("/api/media/upload", { method: "POST", body: fd });
        const directData = await directRes.json().catch(() => ({}));
        if (!directRes.ok) {
          throw new Error(directData.error || "Direct upload failed.");
        }
        finalUrl = directData.publicUrl || directData.url;
        finalKey = directData.key;
        finalProvider = directData.provider;
      }

      const d = await api(`/api/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          approvalVideoUrl: finalUrl,
          proofVideoPath: finalKey || null,
          proofVideoProvider: finalProvider || null,
          studioNotes: studioNotes || "Fresh from the studio, inspect your 360-degree craft finish.",
          status: "approval_shared",
          note: "360-degree craft proof video uploaded and shared with customer",
        }),
      });
      syncFromOrder(d.order);
      setNotice("360-degree video uploaded (storage) and shared with customer.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload video");
    } finally {
      setUploadingVideo(false);
      setBusy(false);
    }
  };

  const handleSaveVideoLink = async (shareWithCustomer: boolean) => {
    const cleanUrl = videoLinkInput.trim();
    if (!cleanUrl) {
      setError("Paste a valid public shareable video URL first.");
      return;
    }
    await patch(
      {
        approvalVideoUrl: cleanUrl,
        proofVideoPath: null,
        proofVideoProvider: "external",
        studioNotes: studioNotes || "Fresh from the studio, inspect your 360-degree craft finish.",
        ...(shareWithCustomer ? { status: "approval_shared" } : {}),
        note: shareWithCustomer
          ? "360-degree shareable video link saved and shared for approval"
          : "360-degree video link updated",
      },
      shareWithCustomer ? "Video link saved and shared with customer." : "Video link saved."
    );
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
        <Link href="/admin" className="mt-4 inline-flex min-h-[44px] items-center text-rosegold-dark underline">
          Back to studio panel
        </Link>
      </div>
    );
  }

  const advPct = order.advancePct || 75;
  const balPct = Math.max(0, 100 - advPct);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
  const trackUrl = `${origin}/dashboard/orders/${order.id}?token=${order.trackingToken}`;

  // Tailored WhatsApp message based on current order status
  let waMessage = `Hi ${order.customerName}, update on your DIKOR 3D order #${order.id} (${order.title}): Current status is "${STATUS_LABELS[order.status] || order.status}". View live progress: ${trackUrl}`;
  if (!order.advancePaid && order.totalPrice > 0) {
    waMessage =
      balPct === 0
        ? `Hi ${order.customerName}, your DIKOR order #${order.id} (${order.title}) is queued. Complete payment (${inr(order.advanceAmount)}) here so we can begin crafting: ${trackUrl}`
        : `Hi ${order.customerName}, your DIKOR order #${order.id} (${order.title}) is queued. Complete the ${advPct}% advance (${inr(order.advanceAmount)}) here so we can begin sculpting: ${trackUrl}`;
  } else if (order.status === "approval_shared") {
    waMessage = `Hi ${order.customerName}, your 360-degree craft proof video for Order #${order.id} (${order.title}) is ready for review. Please inspect & approve here: ${trackUrl}`;
  } else if (order.status === "changes_requested") {
    waMessage = `Hi ${order.customerName}, our studio received your tweak request for Order #${order.id} (${order.title}) and is refining the hand-painted finish now. Track here: ${trackUrl}`;
  } else if (order.status === "approved" && !order.balancePaid && balPct > 0) {
    waMessage = `Hi ${order.customerName}, thank you for approving Order #${order.id}. Clear the ${balPct}% balance (${inr(order.balanceAmount)}) here to dispatch: ${trackUrl}`;
  } else if (order.status === "shipped") {
    waMessage = `Hi ${order.customerName}, Order #${order.id} (${order.title}) has shipped via ${order.courierPartner || "BlueDart Express"} (AWB: ${order.trackingNumber || "updating"}). Track: ${trackUrl}`;
  }

  const waDigits = normalizePhoneForWa(order.customerPhone);
  const waUpdateUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(waMessage)}`;

  // 7-day video retention indicator
  let videoExpiryStatus = "Auto-deletes 7 days after delivery";
  if (order.proofVideoDeletedAt) {
    videoExpiryStatus = `Auto-removed on ${formatDateTime(order.proofVideoDeletedAt)}`;
  } else if (order.deliveredAt) {
    const expiryDate = new Date(new Date(order.deliveredAt).getTime() + 7 * 24 * 60 * 60 * 1000);
    const msLeft = expiryDate.getTime() - Date.now();
    const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));
    videoExpiryStatus =
      daysLeft <= 0
        ? "Expired (>7 days post-delivery), eligible for cleanup"
        : `Auto-expires on ${expiryDate.toLocaleDateString("en-IN")} (${daysLeft} day(s) left)`;
  }

  const events = Array.isArray(order.events) ? [...order.events].reverse() : [];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6 md:px-8 md:pb-28 md:pt-32">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin"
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
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-gold-dark">
              {order.category} · #{order.id}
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
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs uppercase tracking-wider text-[#1D4E32] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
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
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs uppercase tracking-wider text-[#7D2B33] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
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
              <div className="rounded-sm border border-charcoal/10 bg-white p-5 sm:p-6 md:p-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl text-charcoal">
                    Order Items ({order.items.length})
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
                          <p className="text-[11px] font-bold uppercase tracking-wider text-rosegold-dark">
                            {it.category} · Qty {it.quantity} · Adv {it.advancePct || advPct}%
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
            <div className="rounded-sm border border-charcoal/10 bg-white p-5 sm:p-6 md:p-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-charcoal">
                  Reference Photos ({order.photos?.length || 0})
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
                  <strong>Free Personalised Name:</strong> &ldquo;{order.tagText || order.subjectName || "None specified"}&rdquo;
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

          {/* 360° Craft Approval Video (75 MB Upload + Public Link) */}
          <Reveal>
            <div className="rounded-sm border border-gold/40 bg-white p-5 sm:p-6 md:p-8">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl text-charcoal">360° Craft Approval Video</h2>
                {order.approvalVideoUrl && (
                  <button
                    type="button"
                    onClick={() => triggerFileDownload(order.approvalVideoUrl!, `${order.id}-360-proof.mp4`)}
                    className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    Download Video
                  </button>
                )}
              </div>

              <div className="mb-4 rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-4 py-2.5 text-xs font-semibold text-[#6D5218]">
                7-Day Post-Delivery Auto-Expiry: {videoExpiryStatus}
                {order.proofVideoProvider ? ` · Provider: ${order.proofVideoProvider}` : ""}
              </div>

              {order.approvalVideoUrl ? (
                <video
                  src={order.approvalVideoUrl}
                  controls
                  playsInline
                  className="aspect-video w-full rounded-sm bg-[#1C1917]"
                />
              ) : (
                <p className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] px-5 py-4 text-xs text-charcoal-muted">
                  No approval video shared yet. Upload a video file (up to 75 MB) or paste a public link below.
                </p>
              )}

              <div className="mt-5 space-y-5">
                {/* Option 1: Direct Upload up to 75 MB */}
                <div className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-4">
                  <label htmlFor={`admin-video-upload-${order.id}`} className="block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Option 1: Direct Storage Upload (Up to 75 MB · MP4, WebM, MOV)
                  </label>
                  <input
                    id={`admin-video-upload-${order.id}`}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="mt-2 min-h-[44px] w-full cursor-pointer text-xs file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border-0 file:bg-[#1C1917] file:px-4 file:py-2 file:text-xs file:font-bold file:text-[#FAF5EC] hover:file:bg-black"
                    onChange={(e) => onVideoFile(e.target.files?.[0] || null)}
                    disabled={busy || uploadingVideo}
                  />
                  {uploadingVideo && (
                    <p className="mt-2 text-xs font-semibold text-rosegold-dark">
                      Uploading video to storage and notifying customer...
                    </p>
                  )}
                </div>

                {/* Option 2: Paste Public Shareable Video Link */}
                <div className="space-y-3 rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-4">
                  <label htmlFor={`admin-video-link-${order.id}`} className="block text-xs font-bold uppercase tracking-wider text-charcoal">
                    Option 2: Paste Public Shareable Video Link (Saves Storage)
                  </label>
                  <input
                    id={`admin-video-link-${order.id}`}
                    type="url"
                    value={videoLinkInput}
                    onChange={(e) => setVideoLinkInput(e.target.value)}
                    placeholder="https://... (direct MP4 or public shareable video URL)"
                    className={`${inputCls} min-h-[44px] text-xs`}
                  />
                  <div className="flex flex-wrap gap-2.5">
                    <GoldButton
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveVideoLink(true)}
                      className="px-5 py-2 text-xs"
                    >
                      Save &amp; Share Link with Customer
                    </GoldButton>
                    <GhostButton
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveVideoLink(false)}
                      className="px-5 py-2 text-xs"
                    >
                      Save Link Only
                    </GhostButton>
                  </div>
                </div>

                {/* Standalone Studio Notes */}
                <div className="space-y-3 border-t border-charcoal/10 pt-4">
                  <Field label="Studio Notes for Customer">
                    <textarea
                      rows={2}
                      className={`${inputCls} text-xs`}
                      value={studioNotes}
                      onChange={(e) => setStudioNotes(e.target.value)}
                      placeholder="e.g. Captured in natural daylight, check fur shading and personalised name..."
                    />
                  </Field>
                  <GhostButton
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      patch({ studioNotes, note: "Studio notes updated" }, "Studio notes saved.")
                    }
                  >
                    Save Studio Notes
                  </GhostButton>
                </div>
              </div>
            </div>
          </Reveal>

          {/* Pricing & Split Payment Overrides */}
          <Reveal>
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-4 font-display text-2xl text-charcoal">
                Price, Timeline &amp; Payment Overrides
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Total Price (INR)">
                  <input
                    type="number"
                    min={0}
                    className={`${inputCls} min-h-[44px]`}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </Field>
                <Field label="Advance %">
                  <input
                    type="number"
                    min={10}
                    max={100}
                    className={`${inputCls} min-h-[44px]`}
                    value={advancePct}
                    onChange={(e) => setAdvancePct(e.target.value)}
                  />
                </Field>
                <Field label="Timeline (Days)">
                  <input
                    type="number"
                    min={1}
                    max={90}
                    className={`${inputCls} min-h-[44px]`}
                    value={timelineDays}
                    onChange={(e) => setTimelineDays(e.target.value)}
                  />
                </Field>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Advance Status">
                  <select
                    className={`${inputCls} min-h-[44px]`}
                    value={advancePaid ? "paid" : "pending"}
                    onChange={(e) => setAdvancePaid(e.target.value === "paid")}
                  >
                    <option value="pending">Pending ({advancePct || 75}%)</option>
                    <option value="paid">Paid ({advancePct || 75}%)</option>
                  </select>
                </Field>
                <Field label="Balance Status">
                  <select
                    className={`${inputCls} min-h-[44px]`}
                    value={balancePaid ? "paid" : "pending"}
                    onChange={(e) => setBalancePaid(e.target.value === "paid")}
                  >
                    <option value="pending">
                      Pending ({Math.max(0, 100 - (Number(advancePct) || 75))}%)
                    </option>
                    <option value="paid">
                      Paid ({Math.max(0, 100 - (Number(advancePct) || 75))}%)
                    </option>
                  </select>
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
                      advancePct: Number(advancePct) || 75,
                      timelineDays: Number(timelineDays) || 14,
                      advancePaid,
                      balancePaid,
                      note: `Pricing/payment overrides saved (Total: ${inr(Number(price) || 0)})`,
                    },
                    "Price & payment overrides saved."
                  )
                }
              >
                Save Price &amp; Payment Overrides ({price ? inr(Number(price) || 0) : "Quote"})
              </GoldButton>
            </div>
          </Reveal>

          {/* Shipping Details */}
          <Reveal>
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Courier &amp; AWB Details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Courier Partner">
                  <input
                    className={`${inputCls} min-h-[44px]`}
                    value={courierPartner}
                    onChange={(e) => setCourierPartner(e.target.value)}
                    placeholder="BlueDart Express / Delhivery"
                  />
                </Field>
                <Field label="Air Waybill (AWB) / Tracking Number">
                  <input
                    className={`${inputCls} min-h-[44px]`}
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="BLUEDART-84920492"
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

          {/* Send Custom Email to Customer */}
          <Reveal>
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-2 font-display text-2xl text-charcoal">Send Custom Email to Customer</h2>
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
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Advance Order Status</h2>
              <div className="flex flex-wrap gap-3">
                {NEXT.filter((n) => n.from.includes(order.status)).map((n) => {
                  const label =
                    n.to === "advance_paid"
                      ? balPct === 0
                        ? "Mark Payment Paid (100%)"
                        : `Mark Advance Paid (${advPct}%)`
                      : n.to === "balance_paid"
                        ? `Mark Balance Paid (${balPct}%)`
                        : n.label;
                  const note =
                    n.to === "balance_paid" && balPct > 0
                      ? `Final ${balPct}% balance payment confirmed`
                      : n.note;
                  return (
                    <GoldButton
                      key={n.to}
                      type="button"
                      disabled={busy}
                      onClick={() => patch({ status: n.to, note }, `Order updated to ${label}.`)}
                    >
                      {label}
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
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-4 font-display text-2xl text-charcoal">Event Audit Log</h2>
              {events.length === 0 ? (
                <p className="text-xs text-charcoal-muted">No events recorded yet.</p>
              ) : (
                <ol className="divide-y divide-charcoal/10">
                  {events.map((ev: OrderEvent, idx: number) => (
                    <li key={idx} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <span className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-charcoal">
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
            <div className="rounded-sm border border-charcoal/10 bg-white p-6 md:p-8">
              <h2 className="mb-5 font-display text-2xl text-charcoal">Journey</h2>
              <OrderTimeline status={order.status} />
              <div className="mt-6 space-y-2 border-t border-charcoal/10 pt-5 text-xs">
                <div className="flex justify-between">
                  <span className="text-charcoal-muted">
                    {balPct === 0 ? "100% Payment:" : `${advPct}% Advance:`}
                  </span>
                  <span className="font-bold">{order.advancePaid ? "Paid" : "Pending"}</span>
                </div>
                {balPct > 0 && (
                  <div className="flex justify-between">
                    <span className="text-charcoal-muted">{balPct}% Balance:</span>
                    <span className="font-bold">{order.balancePaid ? "Paid" : "Pending"}</span>
                  </div>
                )}
              </div>
              <div className="mt-5 space-y-2 border-t border-charcoal/10 pt-4">
                <a
                  href={waUpdateUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm bg-[#1D4E32] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
                >
                  WhatsApp Customer
                </a>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#7D2B33] transition-colors hover:bg-[#F3DFDF]"
                  >
                    Delete Order
                  </button>
                ) : (
                  <div className="space-y-2 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] p-3">
                    <p className="text-[11px] font-semibold text-[#7D2B33]">
                      Permanently delete order #{order.id}?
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
                            router.push("/admin?tab=orders");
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
