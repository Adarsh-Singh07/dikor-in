"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PhotoPicker from "./PhotoPicker";
import type { DraftPhotoItem } from "@/lib/draft-store";
import { StatusPill } from "@/components/ui";
import { useAuth, api } from "@/lib/client";
import { whatsappOrderLink } from "@/lib/catalog";
import { startRazorpayCheckout, prefetchRazorpayCheckout } from "@/lib/razorpay-client";
import { inr, advanceAmount, balanceAmount, type Order } from "@/lib/types";
export default function OrderDetail({ id, backHref }: { id: string; backHref: string }) {
  const { me } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackingToken, setTrackingToken] = useState("");
  const [busy, setBusy] = useState(false);

  const [photos, setPhotos] = useState<DraftPhotoItem[]>([]);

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
  const handleInitiatePayment = async (type: "advance" | "balance") => {
    if (!order) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const amountInr = type === "advance" ? advanceAmount(order) : balanceAmount(order);
      const payLabel = "payment";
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

  const open = !["cancelled", "delivered"].includes(order.status);
  const due = !order.advancePaid
    ? advanceAmount(order)
    : !order.balancePaid && ["approved", "balance_pending"].includes(order.status)
      ? balanceAmount(order)
      : 0;
  const limit = 12 - order.photos.length;
  const chat = whatsappOrderLink(`I have a question about DIKOR order ${order.id}.`);
  const action =
    "inline-flex min-h-11 items-center justify-center rounded-lg bg-charcoal px-5 text-sm font-semibold text-white disabled:opacity-50";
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
  return (
    <div className="mx-auto min-h-screen max-w-2xl space-y-5 break-words px-4 pb-32 pt-24 text-sm text-charcoal">
      <Link href={backHref} className="inline-flex min-h-11 items-center underline">
        ← {me ? "My orders" : "Home"}
      </Link>
      <div className="space-y-3 rounded-xl border border-charcoal/10 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>#{id}</span>
          <StatusPill status={order.status} />
        </div>
        <h1 className="font-display text-3xl">{order.title}</h1>
        {order.items?.length ? (
          order.items.map((item) => (
            <p key={item.id}>
              {item.subjectName || item.title} · {item.sizeLabel} × {item.quantity}
            </p>
          ))
        ) : (
          <p>{order.size}</p>
        )}
        <p className="font-semibold">
          {order.totalPrice ? `Total ${inr(order.totalPrice)}` : "Quote via WhatsApp"}
          {order.advancePaid && (!balanceAmount(order) || order.balancePaid) ? " · Paid" : ""}
        </p>
        {open && due > 0 && (
          <button
            className={action}
            disabled={busy}
            onClick={() => handleInitiatePayment(order.advancePaid ? "balance" : "advance")}
          >
            Pay {inr(due)}
          </button>
        )}
        {order.trackingNumber && (
          <p>
            {order.courierPartner} · {order.trackingNumber}
          </p>
        )}
        {order.status === "delivered" && (
          <Link
            className={action}
            href={`/invoice/${id}?token=${encodeURIComponent(trackingToken || order.trackingToken)}`}
          >
            View invoice
          </Link>
        )}
      </div>
      {open &&
        !order.photosPurgedAt &&
        limit > 0 &&
        (me ? (
          <section className="space-y-3 rounded-xl border border-charcoal/15 p-4">
            <h2 className="font-semibold">
              Reference photos{order.photos.length ? ` · ${order.photos.length} saved` : ""}
            </h2>
            <PhotoPicker
              onChange={setPhotos}
              photos={photos}
              onBusy={setBusy}
              disabled={busy}
              limit={limit}
            />
            {photos.length > 0 && (
              <button disabled={busy} onClick={savePhotos} className={action}>
                Save photos
              </button>
            )}
          </section>
        ) : (
          <Link
            className="block underline"
            href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${id}${tokenQs}`)}`}
          >
            Sign in to add photos
          </Link>
        ))}
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <a href={chat} className="inline-flex min-h-11 items-center font-semibold underline">
        Contact the studio on WhatsApp ↗
      </a>
    </div>
  );
}
