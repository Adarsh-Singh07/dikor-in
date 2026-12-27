import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { inr, STATUS_LABELS, type Order } from "@/lib/types";

type Summary = Pick<
  Order,
  "id" | "title" | "createdAt" | "status" | "totalPrice" | "advancePaid" | "advancePct" | "balancePaid"
> & {
  items?: Order["items"];
  photos?: string[];
  customerName?: string;
  customerPhone?: string | null;
  source?: string;
};

export function paymentDue(o: Summary) {
  return (
    o.status !== "cancelled" &&
    o.status !== "delivered" &&
    o.totalPrice > 0 &&
    (!o.advancePaid || (o.advancePct < 100 && !o.balancePaid))
  );
}

export function orderStage(o: Summary) {
  if (o.status === "cancelled" || o.status === "delivered") return STATUS_LABELS[o.status];
  if (!o.totalPrice) return "Awaiting quote";
  if (paymentDue(o)) return "Payment due";
  return ["photos_received", "advance_paid", "advance_pending", "balance_pending", "balance_paid"].includes(o.status)
    ? "Paid"
    : STATUS_LABELS[o.status];
}

export function OrdersHeading({ studio = false }: { studio?: boolean }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <h1 className="font-display text-3xl text-charcoal sm:text-4xl">
        {studio ? "Orders" : "My orders"}
      </h1>
      <Link
        href={studio ? "/dashboard?tab=manual" : "/order"}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-charcoal px-4 text-sm font-semibold text-cream transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 sm:px-5"
      >
        <Plus size={16} aria-hidden="true" />
        {studio ? "Add DM order" : "New order"}
      </Link>
    </header>
  );
}

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

function stageTone(o: Summary) {
  if (o.status === "cancelled") return "bg-[#FAEEEE] text-[#7D2B33] border-[#7D2B33]/20";
  if (o.status === "delivered") return "bg-[#EFF5F0] text-[#1D4E32] border-[#1D4E32]/20";
  if (paymentDue(o)) return "bg-[#FDF6E7] text-[#7A5410] border-[#9E7B34]/30";
  if (o.advancePaid) return "bg-[#EFF5F0] text-[#1D4E32] border-[#1D4E32]/20";
  return "bg-[#F4EFEA] text-charcoal-soft border-charcoal/10";
}

function getThumb(o: Summary): string {
  const itemImg = o.items?.find((it) => Boolean(it.imageUrl))?.imageUrl;
  if (itemImg) return itemImg;
  if (Array.isArray(o.photos) && o.photos.length > 0 && o.photos[0]) return o.photos[0];
  return "";
}

export function OrderList({
  orders,
  studio = false,
  empty,
}: {
  orders: Summary[];
  studio?: boolean;
  empty: string;
}) {
  if (!orders.length) {
    return (
      <div className="rounded-xl border border-charcoal/10 bg-white px-6 py-10 text-center text-sm text-charcoal-soft">
        {empty}
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {orders.map((o) => {
        const thumb = getThumb(o);
        const sourceLabel = ({
          web: "Website",
          manual_admin: "Studio",
          whatsapp: "WhatsApp",
          instagram: "Instagram",
        } as Record<string, string>)[o.source || "web"];

        return (
          <li key={o.id}>
            <Link
              href={(studio ? "/admin/orders/" : "/dashboard/orders/") + o.id}
              className="group flex items-center gap-3.5 rounded-xl border border-charcoal/10 bg-white p-3.5 transition-colors hover:border-charcoal/25 hover:bg-[#FFFDFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 sm:gap-4 sm:p-4"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-charcoal/10 bg-[#F4EFEA] sm:h-16 sm:w-16">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={o.title}
                    width={64}
                    height={64}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-display text-xl text-charcoal-soft" aria-hidden="true">
                    {(o.title || "D").trim().charAt(0).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-charcoal-soft">
                  <span className="font-mono text-[11px] font-medium text-charcoal/70">{o.id}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dateFmt.format(new Date(o.createdAt))}</span>
                  {studio && sourceLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{sourceLabel}</span>
                    </>
                  )}
                </div>

                <h2 className="mt-1 truncate text-base font-semibold text-charcoal group-hover:underline underline-offset-4">
                  {o.title}
                </h2>

                {studio && (o.customerName || o.customerPhone) && (
                  <p className="mt-0.5 truncate text-xs text-charcoal-soft">
                    {[o.customerName, o.customerPhone].filter(Boolean).join(" · ")}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
                  <span
                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${stageTone(o)}`}
                  >
                    {orderStage(o)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-charcoal">
                    {o.totalPrice ? inr(o.totalPrice) : "Quote"}
                  </span>
                </div>
              </div>

              <div className="hidden shrink-0 items-center gap-4 sm:flex">
                <span
                  className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium ${stageTone(o)}`}
                >
                  {orderStage(o)}
                </span>
                <span className="min-w-[4.5rem] text-right text-sm font-semibold tabular-nums text-charcoal">
                  {o.totalPrice ? inr(o.totalPrice) : "Quote"}
                </span>
              </div>

              <ChevronRight
                className="shrink-0 text-charcoal/40 transition-transform group-hover:translate-x-0.5 group-hover:text-charcoal"
                size={18}
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
