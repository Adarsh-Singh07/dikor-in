"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { StatusPill, GoldButton, GhostButton } from "@/components/ui";
import { whatsappOrderLink, DELIVERY_WINDOW_TEXT } from "@/lib/catalog";
import { startRazorpayCheckout, prefetchRazorpayCheckout } from "@/lib/razorpay-client";
import { inr, advanceAmount, balanceAmount, STATUS_LABELS, type Order } from "@/lib/types";

type TabKey = "all" | "action" | "studio" | "delivered";

function needsCustomerAction(o: Order): boolean {
  if (o.status === "cancelled") return false;
  const advDue = !o.advancePaid && o.totalPrice >= 100 && advanceAmount(o) >= 1;
  const videoWaiting = o.status === "approval_shared";
  const balDue =
    !o.balancePaid &&
    o.advancePaid &&
    o.totalPrice >= 100 &&
    balanceAmount(o) >= 1 &&
    ["approved", "balance_pending"].includes(o.status);
  return advDue || videoWaiting || balDue;
}

function isInStudio(o: Order): boolean {
  return !["delivered", "cancelled"].includes(o.status);
}

export default function CustomerDashboardView({
  initialOrders,
  customerName,
}: {
  initialOrders: Order[];
  customerName: string;
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [tab, setTab] = useState<TabKey>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    prefetchRazorpayCheckout();
  }, []);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      action: orders.filter(needsCustomerAction).length,
      studio: orders.filter(isInStudio).length,
      delivered: orders.filter((o) => o.status === "delivered").length,
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === "action" && !needsCustomerAction(o)) return false;
      if (tab === "studio" && !isInStudio(o)) return false;
      if (tab === "delivered" && o.status !== "delivered") return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        (o.subjectName || "").toLowerCase().includes(q) ||
        (o.tagText || "").toLowerCase().includes(q) ||
        (o.city || "").toLowerCase().includes(q)
      );
    });
  }, [orders, tab, search]);

  const handlePay = async (order: Order, type: "advance" | "balance") => {
    setBusyId(order.id);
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
        trackingToken: order.trackingToken,
        customerName: order.customerName,
        customerEmail: order.customerEmail,
        customerPhone: order.customerPhone,
      });

      if (result.status === "success") {
        if (result.order) {
          setOrders((prev) => prev.map((item) => (item.id === order.id ? result.order! : item)));
        } else {
          const res = await fetch(`/api/orders/${order.id}?token=${encodeURIComponent(order.trackingToken)}`);
          const data = await res.json().catch(() => ({}));
          if (data.order) {
            setOrders((prev) => prev.map((item) => (item.id === order.id ? data.order : item)));
          }
        }
        setNotice(
          `Payment verified (${result.razorpay_payment_id}) for Order #${order.id}.`
        );
      } else {
        setError(result.message);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open Razorpay Checkout.");
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "action", label: "Action Needed", count: counts.action },
    { key: "studio", label: "In Studio", count: counts.studio },
    { key: "delivered", label: "Delivered", count: counts.delivered },
  ];

  const firstName = (customerName || "Friend").split(" ")[0];

  return (
    <div className="mx-auto max-w-7xl px-5 pb-28 pt-32 md:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-charcoal/10 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-rosegold-dark">
            My DIKOR Studio
          </p>
          <h1 className="mt-2 font-display text-4xl text-charcoal md:text-5xl">
            Hello, {firstName}.
          </h1>
          <p className="mt-2 text-sm text-charcoal-muted">
            Track your hand-painted PLA keepsakes from sculpting to doorstep delivery ({DELIVERY_WINDOW_TEXT}).
          </p>
        </div>
        <Link
          href="/order#order-builder"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-7 py-3 text-sm font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rosegold-dark focus-visible:ring-offset-2"
        >
          + New Order
        </Link>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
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
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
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

      {orders.length === 0 ? (
        <div className="rounded-sm border border-dashed border-gold/50 bg-white/80 p-10 text-center md:p-14">
          <h2 className="font-display text-3xl text-charcoal">No keepsakes yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-charcoal-muted">
            Upload 4 clear reference photos and our Jalandhar studio will craft your custom PLA miniature.
          </p>
          <Link
            href="/order#order-builder"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-8 py-3 text-sm font-bold uppercase tracking-[0.14em] text-cream transition-colors hover:bg-black"
          >
            Start Your First Keepsake
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Tabs + Search Bar */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order filter tabs">
              {tabs.map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                      active
                        ? "border-charcoal bg-charcoal text-cream"
                        : "border-charcoal/15 bg-white text-charcoal-soft hover:border-rosegold hover:text-charcoal"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] ${
                        active ? "bg-cream/20 text-cream" : "bg-cream-dark text-charcoal"
                      }`}
                    >
                      {t.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex w-full items-center gap-2 lg:w-80">
              <label htmlFor="customer-order-search" className="sr-only">
                Search your orders
              </label>
              <input
                id="customer-order-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by order ID, pet name, or city..."
                className="min-h-[44px] w-full rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-sm text-charcoal placeholder:text-charcoal-muted/70 focus:border-rosegold focus:outline-none focus:ring-2 focus:ring-rosegold/20"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="min-h-[44px] shrink-0 rounded-sm border border-charcoal/20 bg-white px-3 text-xs font-semibold text-charcoal-soft hover:bg-cream"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-sm border border-charcoal/15 bg-white p-10 text-center">
              <p className="font-display text-2xl text-charcoal">No matching orders</p>
              <p className="mt-1 text-sm text-charcoal-muted">
                No orders matched your current tab or search query.
              </p>
              <GhostButton
                type="button"
                className="mt-5"
                onClick={() => {
                  setTab("all");
                  setSearch("");
                }}
              >
                Show All Orders
              </GhostButton>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {filtered.map((o) => {
                const adv = advanceAmount(o);
                const bal = balanceAmount(o);
                const needsAdv = !o.advancePaid && o.totalPrice >= 100 && adv >= 1 && o.status !== "cancelled";
                const needsVideoReview = o.status === "approval_shared";
                const needsBal =
                  !o.balancePaid &&
                  o.advancePaid &&
                  o.totalPrice >= 100 &&
                  bal >= 1 &&
                  ["approved", "in_production", "balance_pending"].includes(o.status);
                const showInvoice = o.status === "delivered" || o.balancePaid;

                const paidPct = o.totalPrice
                  ? o.advancePaid && o.balancePaid
                    ? 100
                    : o.advancePaid
                      ? o.advancePct || 75
                      : 0
                  : 0;

                const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
                const orderTrackUrl = `${origin}/dashboard/orders/${o.id}?token=${o.trackingToken}`;
                const waSupportUrl = whatsappOrderLink(
                  `Hi DIKOR Support, I need an update on Order #${o.id} (${o.title}). Current status: ${STATUS_LABELS[o.status] || o.status}. Link: ${orderTrackUrl}`
                );

                return (
                  <article
                    key={o.id}
                    className="flex flex-col justify-between rounded-sm border border-charcoal/15 bg-white p-6 transition-colors hover:border-rosegold/50"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-dark">
                            {o.category} · #{o.id}
                          </p>
                          <h2 className="mt-1 font-display text-2xl leading-snug text-charcoal">
                            <Link href={`/dashboard/orders/${o.id}`} className="hover:text-rosegold-dark">
                              {o.title}
                            </Link>
                          </h2>
                          <p className="mt-1 text-xs text-charcoal-muted">
                            {o.size} · {o.city || "Pan India"} ·{" "}
                            {new Date(o.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                        <span className="shrink-0 font-display text-2xl text-charcoal">
                          {o.totalPrice ? inr(o.totalPrice) : "WhatsApp Quote"}
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <StatusPill status={o.status} />
                        {(o.tagText || o.subjectName) && (
                          <span className="text-xs text-charcoal-soft">
                            Name: <strong>{o.tagText || o.subjectName}</strong>
                          </span>
                        )}
                      </div>

                      {/* Visual Split-Payment Progress */}
                      {o.totalPrice > 0 ? (
                        <div className="mt-5 rounded-sm border border-charcoal/10 bg-cream/60 p-4">
                          <div className="flex items-center justify-between text-xs font-semibold text-charcoal">
                            <span>Split Payment Progress</span>
                            <span>{paidPct}% Cleared</span>
                          </div>
                          <div
                            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-charcoal/10"
                            role="progressbar"
                            aria-valuenow={paidPct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="Payment progress"
                          >
                            <div
                              className="h-full bg-emerald-700 transition-all duration-300"
                              style={{ width: `${paidPct}%` }}
                            />
                          </div>
                          <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                            <div className="text-charcoal-soft">
                              <span className="block text-[11px] uppercase tracking-wider text-charcoal-muted">
                                75% Advance
                              </span>
                              <span className={o.advancePaid ? "font-bold text-emerald-800" : "font-semibold text-charcoal"}>
                                {inr(adv)} ({o.advancePaid ? "Paid" : "Pending"})
                              </span>
                            </div>
                            <div className="text-right text-charcoal-soft">
                              <span className="block text-[11px] uppercase tracking-wider text-charcoal-muted">
                                25% Balance
                              </span>
                              <span className={o.balancePaid ? "font-bold text-emerald-800" : "font-semibold text-charcoal"}>
                                {inr(bal)} ({o.balancePaid ? "Paid" : "After Video Approval"})
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-5 rounded-sm border border-charcoal/10 bg-cream/60 p-4 text-xs text-charcoal-soft">
                          Custom Gifting pricing is confirmed directly on WhatsApp before crafting begins.
                        </div>
                      )}
                    </div>

                    {/* Crisp CTA Action Strip */}
                    <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-charcoal/10 pt-4">
                      {needsVideoReview && (
                        <Link
                          href={`/dashboard/orders/${o.id}#proof-video`}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-rosegold px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-rosegold-dark"
                        >
                          Review 360° Video
                        </Link>
                      )}

                      {needsAdv && (
                        <GoldButton
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() => handlePay(o, "advance")}
                          className="px-5 py-2.5 text-xs"
                        >
                          {busyId === o.id ? "Opening Razorpay..." : `Pay 75% Advance (${inr(adv)})`}
                        </GoldButton>
                      )}

                      {needsBal && (
                        <GoldButton
                          type="button"
                          disabled={busyId === o.id}
                          onClick={() => handlePay(o, "balance")}
                          className="px-5 py-2.5 text-xs"
                        >
                          {busyId === o.id ? "Opening Razorpay..." : `Pay 25% Balance (${inr(bal)})`}
                        </GoldButton>
                      )}

                      {showInvoice && (
                        <Link
                          href={`/invoice/${o.id}?token=${encodeURIComponent(o.trackingToken)}`}
                          target="_blank"
                          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-gold-dark px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:bg-cream-dark"
                        >
                          View Tax Invoice
                        </Link>
                      )}

                      <Link
                        href={`/dashboard/orders/${o.id}`}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:border-charcoal"
                      >
                        Track &amp; Details
                      </Link>

                      <a
                        href={waSupportUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-emerald-700/30 bg-emerald-50 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-900 transition-colors hover:bg-emerald-100"
                      >
                        WhatsApp Support
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
