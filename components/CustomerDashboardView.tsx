"use client";

import { useState } from "react";
import { OrdersHeading, OrderList, paymentDue } from "./OrderList";
import type { Order } from "@/lib/types";

type TabKey = "all" | "action" | "studio" | "delivered";

function isInStudio(o: Order): boolean {
  return !["delivered", "cancelled"].includes(o.status);
}

export default function CustomerDashboardView({
  initialOrders,
}: {
  initialOrders: Order[];
}) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<TabKey>("all");
  const orders = initialOrders.filter(
    (o) =>
      [o.title, o.id, o.subjectName].join(" ").toLowerCase().includes(search.trim().toLowerCase()) &&
      (tab === "all" ||
        (tab === "action"
          ? paymentDue(o)
          : tab === "studio"
            ? isInStudio(o)
            : o.status === "delivered")),
  );
  return (
    <div className="space-y-5">
      <OrdersHeading />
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
      <OrderList orders={orders} empty={initialOrders.length ? "No matching orders." : "You haven’t placed an order yet."} />
    </div>
  );
}
