"use client";

import { useState } from "react";
import Link from "next/link";
import { StatusPill } from "@/components/ui";
import { inr, advanceAmount, balanceAmount, type Order } from "@/lib/types";

type TabKey = "all" | "action" | "studio" | "delivered";

function needsCustomerAction(o: Order): boolean {
  if (o.status === "cancelled") return false;
  const advDue = !o.advancePaid && o.totalPrice >= 100 && advanceAmount(o) >= 1;
  const balDue =
    !o.balancePaid &&
    o.advancePaid &&
    o.totalPrice >= 100 &&
    balanceAmount(o) >= 1 &&
    ["approved", "balance_pending"].includes(o.status);
  return advDue || balDue;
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
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const orders = initialOrders.filter(
    (o) =>
      [o.title, o.id, o.subjectName].join(" ").toLowerCase().includes(search.trim().toLowerCase()) &&
      (tab === "all" ||
        (tab === "action"
          ? needsCustomerAction(o)
          : tab === "studio"
            ? isInStudio(o)
            : o.status === "delivered")),
  );
  return (
    <div className="mx-auto min-h-screen max-w-3xl space-y-5 px-4 pb-32 pt-28 text-charcoal">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl sm:text-4xl">My orders</h1>
        <Link
          href="/order"
          className="inline-flex min-h-11 items-center rounded-lg bg-charcoal px-4 text-sm font-semibold text-white"
        >
          Order now
        </Link>
      </header>
      {initialOrders.length > 3 && (
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Search orders"
            placeholder="Search orders"
            className="min-h-11 min-w-0 flex-1 rounded-lg border px-3"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Order status"
            className="min-h-11 rounded-lg border px-3"
            value={tab}
            onChange={(e) => setTab(e.target.value as TabKey)}
          >
            <option value="all">All orders</option>
            <option value="action">Payment due</option>
            <option value="studio">Active</option>
            <option value="delivered">Delivered</option>
          </select>
        </div>
      )}
      {!orders.length && (
        <p>
          {initialOrders.length
            ? "No matching orders."
            : `Hi ${customerName.split(" ")[0]}, your orders will appear here.`}
        </p>
      )}
      {orders.map((o) => (
        <Link
          key={o.id}
          className="block space-y-2 break-words rounded-xl border border-charcoal/10 bg-white p-4 text-sm hover:border-gold-dark"
          href={`/dashboard/orders/${o.id}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>#{o.id}</span>
            <StatusPill status={o.status} />
          </div>
          <h2 className="text-lg font-semibold">{o.title}</h2>
          <div className="flex flex-wrap justify-between gap-2">
            <span>{o.totalPrice ? inr(o.totalPrice) : "Quote via WhatsApp"}</span>
            <span className="font-semibold underline">
              {needsCustomerAction(o) ? "Pay now" : o.status === "delivered" ? "View invoice" : "View order"}{" "}
              →
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
