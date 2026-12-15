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
      const advPct = order.advancePct || 75;
      const balPct = Math.max(0, 100 - advPct);
      const label =
        type === "advance"
          ? advPct === 100
            ? "Full Payment"
            : `${advPct}% Advance`
          : `${balPct}% Balance`;
      const result = await startRazorpayCheckout({
        amountPaise: Math.round(amountInr * 100),
        currency: "INR",
        receipt: `${order.id}_${type}`,
        description: `DIKOR 3D Keepsake ${label} - ${order.title}`,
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
    { key: "studio", label: "Active", count: counts.studio },
    { key: "action", label: "Action", count: counts.action },
    { key: "delivered", label: "Delivered", count: counts.delivered },
  ];

  const firstName = (customerName || "Friend").split(" ")[0];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-24 sm:px-6 md:px-8 md:pb-28 md:pt-28">
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-charcoal/10 pb-5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1 className="font-display text-3xl text-charcoal sm:text-4xl">
            Hello, {firstName}
          </h1>
          <p className="mt-1 text-sm text-charcoal-muted">
            {counts.all > 0
              ? `${counts.studio} in progress · ${counts.action} need your review · ${counts.delivered} delivered`
              : `Track your custom keepsakes from sculpting to doorstep (${DELIVERY_WINDOW_TEXT}).`}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
          <Link
            href="/profile"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md border border-charcoal/20 bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal transition-colors duration-150 hover:border-charcoal hover:bg-[#FAF7F2] sm:flex-initial"
          >
            Profile
          </Link>
          <Link
            href="/order#order-builder"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md bg-[#1C1917] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF5EC] transition-colors duration-150 hover:bg-black sm:flex-initial"
          >
            Order Yours
          </Link>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-medium text-[#1D4E32]"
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
          className="mb-6 flex items-center justify-between gap-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-medium text-[#7D2B33]"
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

      {orders.length === 0 ? (
        <div className="rounded-md border border-charcoal/15 bg-white p-8 text-center sm:p-12">
          <h2 className="font-display text-2xl text-charcoal sm:text-3xl">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-charcoal-muted">
            Pick a custom dog, cat, or gift piece and share 4 clear photos to begin.
          </p>
          <Link
            href="/order#order-builder"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#1C1917] px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#FAF5EC] transition-colors duration-150 hover:bg-black"
          >
            Order Yours
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Clean Filter Tabs + Optional Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                    className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                      active
                        ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                        : "border-charcoal/15 bg-white text-charcoal-soft hover:border-charcoal"
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="opacity-75">({t.count})</span>
                  </button>
                );
              })}
            </div>

            {orders.length > 2 && (
              <div className="flex w-full items-center gap-2 sm:w-64">
                <label htmlFor="customer-order-search" className="sr-only">
                  Search your orders
                </label>
                <input
                  id="customer-order-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID or pet name..."
                  className="min-h-[40px] w-full rounded-md border border-charcoal/20 bg-white px-3.5 py-1.5 text-xs text-charcoal placeholder:text-charcoal-muted/70 focus:border-charcoal focus:outline-none"
                />
              </div>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-md border border-charcoal/15 bg-white p-8 text-center">
              <p className="font-display text-xl text-charcoal">No matching orders</p>
              <GhostButton
                type="button"
                className="mt-4"
                onClick={() => {
                  setTab("all");
                  setSearch("");
                }}
              >
                Show All
              </GhostButton>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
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

                const advPct = o.advancePct || 75;
                const balPct = Math.max(0, 100 - advPct);
                const paidPct = o.totalPrice
                  ? o.advancePaid && (o.balancePaid || balPct === 0)
                    ? 100
                    : o.advancePaid
                      ? advPct
                      : 0
                  : 0;

                const nextStepText = needsVideoReview
                  ? "Ready to review: inspect your 360° video"
                  : needsBal
                    ? `Final balance due: ${inr(bal)}`
                    : needsAdv
                      ? advPct === 100
                        ? `Payment due: ${inr(adv)}`
                        : `Advance due: ${inr(adv)} (${advPct}%)`
                      : o.status === "shipped" && o.trackingNumber
                        ? `In transit · AWB ${o.trackingNumber}`
                        : o.status === "delivered"
                          ? "Delivered · Verified"
                          : `${o.size}${o.tagText || o.subjectName ? ` · "${o.tagText || o.subjectName}"` : ""}`;

                const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
                const waSupportUrl = whatsappOrderLink(
                  `Hi DIKOR Support, quick question on Order #${o.id} (${o.title}): ${origin}/dashboard/orders/${o.id}?token=${o.trackingToken}`
                );

                return (
                  <article
                    key={o.id}
                    className="flex min-w-0 flex-col justify-between gap-3.5 rounded-md border border-charcoal/15 bg-white p-4 transition-colors duration-150 hover:border-charcoal/40 sm:p-5"
                  >
                    <div className="min-w-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-medium text-charcoal-muted">
                            #{o.id} · {o.category}
                          </p>
                          <h2 className="mt-0.5 truncate font-display text-xl text-charcoal">
                            <Link
                              href={`/dashboard/orders/${o.id}`}
                              className="hover:text-rosegold-dark"
                            >
                              {o.title}
                            </Link>
                          </h2>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-display text-lg font-bold text-charcoal">
                            {o.totalPrice ? inr(o.totalPrice) : "Quote"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill status={o.status} />
                        <span
                          className={`truncate text-xs ${
                            needsVideoReview || needsBal || needsAdv
                              ? "font-semibold text-[#6D5218]"
                              : "text-charcoal-muted"
                          }`}
                        >
                          {nextStepText}
                        </span>
                      </div>

                      {o.totalPrice > 0 && (
                        <div className="pt-0.5">
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-full bg-charcoal/10"
                            role="progressbar"
                            aria-valuenow={paidPct}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="Payment progress"
                          >
                            <div
                              className="h-full bg-[#1D4E32] transition-all duration-150"
                              style={{ width: `${paidPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/10 pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {needsVideoReview && (
                          <Link
                            href={`/dashboard/orders/${o.id}#proof-video`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-rosegold-dark px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#7E444D]"
                          >
                            Watch 360° Video
                          </Link>
                        )}
                        {needsAdv && (
                          <GoldButton
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handlePay(o, "advance")}
                            className="min-h-[40px] px-4 py-2 text-xs"
                          >
                            {busyId === o.id
                              ? "Opening..."
                              : advPct === 100
                                ? `Pay 100% (${inr(adv)})`
                                : `Pay ${advPct}% Advance (${inr(adv)})`}
                          </GoldButton>
                        )}
                        {needsBal && (
                          <GoldButton
                            type="button"
                            disabled={busyId === o.id}
                            onClick={() => handlePay(o, "balance")}
                            className="min-h-[40px] px-4 py-2 text-xs"
                          >
                            {busyId === o.id ? "Opening..." : `Pay ${balPct}% Balance (${inr(bal)})`}
                          </GoldButton>
                        )}
                        {!needsVideoReview && !needsAdv && !needsBal && (
                          <Link
                            href={`/dashboard/orders/${o.id}`}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-charcoal/20 bg-white px-4 py-2 text-xs font-semibold text-charcoal transition-colors duration-150 hover:border-charcoal hover:bg-[#FAF7F2]"
                          >
                            View Order
                          </Link>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        {showInvoice && (
                          <Link
                            href={`/invoice/${o.id}?token=${encodeURIComponent(o.trackingToken)}`}
                            target="_blank"
                            className="inline-flex min-h-[40px] items-center font-medium text-charcoal-muted underline underline-offset-4 hover:text-charcoal"
                          >
                            Invoice
                          </Link>
                        )}
                        <a
                          href={waSupportUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[40px] items-center font-medium text-[#1D4E32] underline underline-offset-4 hover:text-[#163C26]"
                        >
                          WhatsApp
                        </a>
                        {(needsVideoReview || needsAdv || needsBal) && (
                          <Link
                            href={`/dashboard/orders/${o.id}`}
                            className="inline-flex min-h-[40px] items-center font-medium text-charcoal underline underline-offset-4"
                          >
                            Details →
                          </Link>
                        )}
                      </div>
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
