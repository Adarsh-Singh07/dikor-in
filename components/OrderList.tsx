import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { inr, STATUS_LABELS, type Order } from "@/lib/types";

type Summary = Pick<Order, "id" | "title" | "createdAt" | "status" | "totalPrice" |
  "advancePaid" | "advancePct" | "balancePaid">;

export function paymentDue(o: Summary) {
  return o.status !== "cancelled" && o.status !== "delivered" && o.totalPrice > 0 &&
    (!o.advancePaid || (o.advancePct < 100 && !o.balancePaid));
}

export function orderStage(o: Summary) {
  if (o.status === "cancelled" || o.status === "delivered") return STATUS_LABELS[o.status];
  if (!o.totalPrice) return "Awaiting quote";
  if (paymentDue(o)) return "Payment due";
  return ["photos_received", "advance_paid", "advance_pending", "balance_pending", "balance_paid"].includes(o.status)
    ? "Paid" : STATUS_LABELS[o.status];
}

export function OrdersHeading({studio = false}: {studio?: boolean}) {
  return <header className="flex items-center justify-between gap-2">
    <h1 className="font-display text-3xl sm:text-4xl">{studio ? "Orders" : "My orders"}</h1>
    <Link href={studio ? "/dashboard?tab=manual" : "/order"}
      className="inline-flex min-h-11 items-center gap-2 rounded-md bg-charcoal px-3 text-sm font-semibold text-cream hover:bg-black sm:px-5">
      <Plus size={16} aria-hidden />{studio ? "Add DM order" : "New order"}
    </Link>
  </header>;
}

const date = new Intl.DateTimeFormat("en-GB", {day:"numeric", month:"short", year:"numeric", timeZone:"Asia/Kolkata"});

export function OrderList({orders, studio = false, empty}: {
  orders: (Summary & {customerName?:string; customerPhone?:string|null; source?:string})[];
  studio?: boolean;
  empty: string;
}) {
  if (!orders.length) return <p className="border-t border-charcoal/15 py-8 text-sm">{empty}</p>;
  return <ul className="divide-y divide-charcoal/15 border-y border-charcoal/15">
    {orders.map(o => {
      const due = paymentDue(o);
      const source = ({web:"Website", manual_admin:"Studio", whatsapp:"WhatsApp", instagram:"Instagram"} as Record<string,string>)[o.source || "web"];
      return <li key={o.id}>
        <Link href={(studio ? "/admin/orders/" : "/dashboard/orders/") + o.id}
          className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 py-5 text-sm hover:bg-white/60 focus-visible:outline-rosegold-dark md:grid-cols-[minmax(0,1fr)_11rem_7rem_1rem] md:px-2">
          <div className="col-span-2 min-w-0 [overflow-wrap:anywhere] md:col-span-1">
            <p className="text-xs text-charcoal-soft">#{o.id} · {date.format(new Date(o.createdAt))}{studio && source && " · "+source}</p>
            <h2 className="mt-1 text-base font-semibold group-hover:underline underline-offset-4">{o.title}</h2>
            {studio && <p className="mt-1 text-charcoal-soft">{[o.customerName,o.customerPhone].filter(Boolean).join(" · ")}</p>}
          </div>
          <span className={due ? "font-medium text-[#853b32]" : "text-charcoal-soft"}>{orderStage(o)}</span>
          <span className="flex items-center justify-end gap-1 font-semibold tabular-nums">
            {o.totalPrice ? inr(o.totalPrice) : "Quote"}
            <ChevronRight className="md:hidden" size={16} aria-hidden />
          </span>
          <ChevronRight className="hidden md:block" size={16} aria-hidden />
        </Link>
      </li>;
    })}
  </ul>;
}
