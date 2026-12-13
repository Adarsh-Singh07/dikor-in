"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import BrandLogo, { DikorSeal } from "@/components/BrandLogo";
import { GoldButton, GhostButton } from "@/components/ui";
import type { OrderItem } from "@/lib/types";

interface OrderData {
  id: string;
  trackingToken: string;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  title: string;
  category: string;
  subjectName?: string;
  tagText?: string;
  size: string;
  material?: string;
  city: string;
  totalPrice: number;
  advancePct?: number;
  advanceAmount: number;
  balanceAmount: number;
  advancePaid: boolean;
  balancePaid: boolean;
  trackingNumber: string | null;
  courierPartner: string | null;
  items?: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export default function InvoicePage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function fetchOrder() {
      try {
        const token = new URLSearchParams(window.location.search).get("token") || "";
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        const res = await fetch(`/api/orders/${orderId}${qs}`);
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data.order) {
          setOrder(data.order);
        } else {
          setLoadError(data.error || "Could not load invoice for this order.");
        }
      } catch (err) {
        console.error("Failed to load order for invoice:", err);
        if (active) setLoadError("Unable to reach server to load this invoice.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (orderId) void fetchOrder();
    return () => {
      active = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF5EC] px-4">
        <p className="text-sm font-semibold text-[#1C1917]">Preparing DIKOR Tax Invoice...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF5EC] px-4 text-center">
        <h1 className="font-display text-2xl text-[#1C1917]">Invoice Not Available</h1>
        <p className="mt-2 max-w-md text-sm text-[#57534E]">
          {loadError || "We could not locate a matching tax invoice for this order ID."}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <GhostButton onClick={() => router.push("/")}>Return to DIKOR</GhostButton>
          <Link
            href="/auth"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm bg-[#1C1917] px-6 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const createdDate = new Date(order.createdAt);
  const year = Number.isNaN(createdDate.getTime()) ? new Date().getFullYear() : createdDate.getFullYear();
  const numericTail = order.id.replace(/\D/g, "").slice(-4);
  const fallbackTail = order.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase() || "1001";
  const invoiceNumber = `INV-${year}-${numericTail || fallbackTail}`;

  const issueDate = new Date(order.updatedAt || order.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const advPct = order.advancePct || 75;
  const balPct = Math.max(0, 100 - advPct);
  const total = order.totalPrice || 0;
  const advTotal =
    typeof order.advanceAmount === "number" && order.advanceAmount > 0
      ? order.advanceAmount
      : total
        ? Math.round((total * advPct) / 100)
        : 0;
  const balTotal =
    typeof order.balanceAmount === "number"
      ? order.balanceAmount
      : total
        ? Math.max(0, total - advTotal)
        : 0;
  const advPaidAmt = order.advancePaid ? advTotal : 0;
  const balPaidAmt = order.balancePaid ? balTotal : 0;
  const balanceDue = Math.max(0, total - advPaidAmt - balPaidAmt);

  const isPaidFull =
    total > 0 && order.advancePaid && (order.balancePaid || balTotal === 0 || balanceDue === 0);

  const statusLabel = isPaidFull
    ? "PAID IN FULL"
    : order.advancePaid
      ? `${advPct}% ADVANCE PAID`
      : "PENDING ADVANCE";

  const statusToneCls = isPaidFull
    ? "border-[#1D4E32]/35 bg-[#EFF5F0] text-[#1D4E32]"
    : order.advancePaid
      ? "border-[#9E7B34]/50 bg-[#F9F3E4] text-[#6D5218]"
      : "border-[#1C1917]/25 bg-[#FAF5EC] text-[#1C1917]";

  const personalisedText = order.tagText || order.subjectName;
  const rawMaterial = order.material || "PLA 3D Print + Hand-Painted Acrylic Finish";
  const materialLabel = rawMaterial.replace(/precision sla resin/gi, "PLA 3D Print");
  const hasItems = Array.isArray(order.items) && order.items.length > 0;

  return (
    <div className="min-h-screen bg-[#FAF5EC] px-4 py-8 pt-24 text-[#1C1917] print:bg-white print:p-0 sm:pt-28">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm;
          }
          body {
            background: #ffffff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      `}</style>

      {/* Action Bar (hidden when printing) */}
      <div className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-[#1C1917]/15 bg-white px-4 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
        >
          Back to Order
        </button>
        <div className="flex flex-wrap gap-3">
          <GhostButton onClick={() => window.print()} className="px-5 py-2.5 text-xs">
            Print Invoice
          </GhostButton>
          <GoldButton onClick={() => window.print()} className="px-5 py-2.5 text-xs">
            Download PDF
          </GoldButton>
        </div>
      </div>

      {/* Printable A4 Tax Invoice Sheet */}
      <article className="relative mx-auto max-w-4xl overflow-hidden rounded-sm border border-[#1C1917]/20 bg-white p-6 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none sm:p-10 md:p-12">
        {/* Subtle Emblem Watermark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03]"
        >
          <DikorSeal size={420} theme="print" />
        </div>

        <div className="relative z-10">
          {/* Header Ledger */}
          <header className="flex flex-col justify-between gap-6 border-b-2 border-[#9E7B34]/60 pb-7 sm:flex-row sm:items-start print:flex-row">
            <div>
              <BrandLogo variant="invoice" href="" theme="print" />
              <div className="mt-4 space-y-0.5 text-xs leading-relaxed text-[#57534E]">
                <p className="font-bold text-[#1C1917]">DIKOR · A Brand of Qanimo</p>
                <p>Jalandhar, Punjab, India · PIN 144001</p>
                <p>
                  Primary Email: <span className="font-medium text-[#1C1917]">orders@dikor.in</span> · Support:{" "}
                  <span className="font-medium text-[#1C1917]">dikorgifts@gmail.com</span>
                </p>
                <p>
                  WhatsApp: <span className="font-medium text-[#1C1917]">+91 98780 70123</span> ·{" "}
                  <span className="font-medium text-[#1C1917]">dikor.in</span>
                </p>
              </div>
            </div>

            <div className="sm:text-right print:text-right">
              <span
                className={`inline-block rounded-sm border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] ${statusToneCls}`}
              >
                {statusLabel}
              </span>
              <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-[#1C1917]">
                TAX INVOICE
              </h1>
              <dl className="mt-2.5 space-y-1 text-xs tabular-nums text-[#57534E]">
                <div className="flex justify-between gap-4 sm:justify-end print:justify-end">
                  <dt>Invoice No:</dt>
                  <dd className="font-bold text-[#1C1917]">{invoiceNumber}</dd>
                </div>
                <div className="flex justify-between gap-4 sm:justify-end print:justify-end">
                  <dt>Order ID:</dt>
                  <dd className="font-bold text-[#1C1917]">#{order.id}</dd>
                </div>
                <div className="flex justify-between gap-4 sm:justify-end print:justify-end">
                  <dt>Issue Date:</dt>
                  <dd className="font-semibold text-[#1C1917]">{issueDate}</dd>
                </div>
                <div className="flex justify-between gap-4 sm:justify-end print:justify-end">
                  <dt>Payment Split Mode:</dt>
                  <dd className="font-semibold text-[#1C1917]">
                    {advPct}% / {balPct}%
                  </dd>
                </div>
              </dl>
            </div>
          </header>

          {/* 2-Column Bill To & Dispatch Cards */}
          <section className="my-7 grid grid-cols-1 gap-5 text-xs leading-relaxed sm:grid-cols-2 print:grid-cols-2">
            <div className="rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/70 p-4">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#6D5218]">
                Bill To
              </h2>
              <p className="text-sm font-bold text-[#1C1917]">{order.customerName}</p>
              {order.customerPhone && (
                <p className="mt-0.5 text-[#57534E]">
                  Phone: <span className="font-medium text-[#1C1917]">{order.customerPhone}</span>
                </p>
              )}
              {order.customerEmail && (
                <p className="text-[#57534E]">
                  Email: <span className="font-medium text-[#1C1917]">{order.customerEmail}</span>
                </p>
              )}
              <p className="text-[#57534E]">
                Destination: <span className="font-medium text-[#1C1917]">{order.city || "Pan-India"}</span>
              </p>
            </div>

            <div className="rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/70 p-4">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#6D5218]">
                Dispatch &amp; Transit
              </h2>
              <p className="text-sm font-bold text-[#1C1917]">11-17d Insured Delivery</p>
              <p className="mt-0.5 text-[#57534E]">
                Courier Partner:{" "}
                <span className="font-medium text-[#1C1917]">{order.courierPartner || "BlueDart Express"}</span>
              </p>
              <p className="text-[#57534E]">
                Tracking AWB:{" "}
                <span className="font-semibold text-[#1C1917]">
                  {order.trackingNumber || "Assigned at studio dispatch"}
                </span>
              </p>
              <p className="text-[#57534E]">Packaging: Insured cushioned protective packaging</p>
            </div>
          </section>

          {/* Itemized Table */}
          <section className="my-7 overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[560px] border-collapse text-left text-xs print:min-w-0">
              <thead>
                <tr className="border-y-2 border-[#1C1917] bg-[#FAF5EC] text-[11px] font-bold uppercase tracking-[0.12em] text-[#1C1917]">
                  <th className="px-3 py-3">Item &amp; Craft Specification</th>
                  <th className="px-3 py-3">Scale</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3">Personalised Name</th>
                  <th className="px-3 py-3 text-right">Subtotal (INR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1917]/10">
                {hasItems ? (
                  order.items!.map((item, idx) => {
                    const qty = Math.max(1, Number(item.quantity) || 1);
                    const unit = Math.max(0, Number(item.unitPrice) || 0);
                    const lineTotal = unit * qty;
                    const itemNameDisplay = item.tagText || item.subjectName;
                    return (
                      <tr key={item.id || `${item.title}-${idx}`}>
                        <td className="px-3 py-4 align-top">
                          <p className="text-sm font-bold text-[#1C1917]">{item.title}</p>
                          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#934F5B]">
                            Category: {item.category}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#57534E]">
                            Material &amp; Finish: {materialLabel}. Display Base sold separately under Gifting.
                          </p>
                          {item.subjectName && item.tagText && item.subjectName !== item.tagText && (
                            <p className="mt-1 text-[11px] text-[#57534E]">
                              Subject: <span className="font-medium text-[#1C1917]">{item.subjectName}</span>
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 text-[11px] text-[#57534E]">
                              Notes: <span className="text-[#1C1917]">{item.notes}</span>
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-4 align-top font-semibold text-[#1C1917]">
                          {item.sizeLabel || "Standard"}
                        </td>
                        <td className="px-3 py-4 text-center align-top font-semibold tabular-nums text-[#1C1917]">
                          {qty}
                        </td>
                        <td className="px-3 py-4 align-top text-[#1C1917]">
                          {itemNameDisplay ? (
                            <>
                              <span className="font-semibold">&ldquo;{itemNameDisplay}&rdquo;</span>
                              <span className="block text-[11px] text-[#57534E]">Included free</span>
                            </>
                          ) : (
                            <span className="text-[#57534E]">Included free</span>
                          )}
                        </td>
                        <td className="px-3 py-4 text-right align-top text-sm font-bold tabular-nums text-[#1C1917]">
                          {lineTotal > 0 ? (
                            <>
                              <span>₹{lineTotal.toLocaleString("en-IN")}</span>
                              {qty > 1 && (
                                <span className="block text-[11px] font-normal text-[#57534E]">
                                  {qty} x ₹{unit.toLocaleString("en-IN")}
                                </span>
                              )}
                            </>
                          ) : (
                            "Quoted on WhatsApp"
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td className="px-3 py-4 align-top">
                      <p className="text-sm font-bold text-[#1C1917]">{order.title}</p>
                      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#934F5B]">
                        Category: {order.category}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#57534E]">
                        Material &amp; Finish: {materialLabel}. Display Base sold separately under Gifting.
                      </p>
                    </td>
                    <td className="px-3 py-4 align-top font-semibold text-[#1C1917]">{order.size}</td>
                    <td className="px-3 py-4 text-center align-top font-semibold tabular-nums text-[#1C1917]">
                      1
                    </td>
                    <td className="px-3 py-4 align-top text-[#1C1917]">
                      {personalisedText ? (
                        <>
                          <span className="font-semibold">&ldquo;{personalisedText}&rdquo;</span>
                          <span className="block text-[11px] text-[#57534E]">Included free</span>
                        </>
                      ) : (
                        <span className="text-[#57534E]">Included free</span>
                      )}
                    </td>
                    <td className="px-3 py-4 text-right align-top text-sm font-bold tabular-nums text-[#1C1917]">
                      {total ? `₹${total.toLocaleString("en-IN")}` : "Quoted on WhatsApp"}
                    </td>
                  </tr>
                )}
                <tr>
                  <td className="px-3 py-3.5 align-top">
                    <p className="font-semibold text-[#1C1917]">
                      Free Pan-India Insured Delivery &amp; Cushioned Packaging
                    </p>
                    <p className="text-[11px] text-[#57534E]">
                      11-17d Insured Delivery from Jalandhar studio (PIN 144001)
                    </p>
                  </td>
                  <td className="px-3 py-3.5 align-top text-[#57534E]">11-17 days</td>
                  <td className="px-3 py-3.5 text-center align-top text-[#57534E]">1</td>
                  <td className="px-3 py-3.5 align-top text-[#57534E]">Complimentary</td>
                  <td className="px-3 py-3.5 text-right align-top font-bold tabular-nums text-[#1D4E32]">
                    FREE (₹0.00)
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* Financial Summary & Payment Terms */}
          <section className="grid grid-cols-1 items-start gap-6 border-t border-[#1C1917]/15 pt-6 sm:grid-cols-[1fr_290px] print:grid-cols-[1fr_290px]">
            <div className="space-y-2 text-[11px] leading-relaxed text-[#57534E]">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C1917]">
                Payment Terms &amp; 48h Transit Cover
              </h3>
              <p>
                {advPct === 100
                  ? "1. Full Payment (100%): Full upfront settlement reserves your sculpting & PLA print slot with zero remaining balance at dispatch."
                  : `1. Split Payment (${advPct}% / ${balPct}%): ${advPct}% advance reserves your sculpting & PLA print slot; ${balPct}% balance is settled after 360-degree craft proof video approval.`}
              </p>
              <p>
                2. Custom made-to-order pieces are covered by our 48-hour unboxing transit damage replacement guarantee when shared with an unedited unboxing video via WhatsApp (+91 98780 70123) or orders@dikor.in.
              </p>
              <p>
                3. Full policy terms:{" "}
                <Link
                  href="/terms-and-conditions"
                  className="font-semibold text-[#934F5B] underline underline-offset-2 print:no-underline"
                >
                  dikor.in/terms-and-conditions
                </Link>
              </p>
            </div>

            <div className="rounded-sm border border-[#1C1917]/20 bg-[#FAF5EC] p-4 text-xs tabular-nums">
              <h3 className="mb-3 border-b border-[#1C1917]/10 pb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#1C1917]">
                Financial Summary
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-[#1C1917]">
                  <span>Gross Total</span>
                  <span className="font-semibold">₹{total.toLocaleString("en-IN")}</span>
                </div>
                <div className="flex justify-between text-[#1D4E32]">
                  <span>
                    {advPct}% {advPct === 100 ? "Upfront" : "Advance"} ({order.advancePaid ? "Paid" : "Pending"})
                  </span>
                  <span className="font-semibold">
                    {order.advancePaid
                      ? `-₹${advPaidAmt.toLocaleString("en-IN")}`
                      : `₹${advTotal.toLocaleString("en-IN")}`}
                  </span>
                </div>
                {balPct > 0 && (
                  <div className="flex justify-between text-[#1D4E32]">
                    <span>
                      {balPct}% Balance ({order.balancePaid ? "Paid" : "Pending"})
                    </span>
                    <span className="font-semibold">
                      {order.balancePaid
                        ? `-₹${balPaidAmt.toLocaleString("en-IN")}`
                        : `₹${balTotal.toLocaleString("en-IN")}`}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#1C1917]/20 pt-2.5 text-sm font-bold text-[#1C1917]">
                  <span>Balance Due</span>
                  <span className={balanceDue === 0 ? "text-[#1D4E32]" : "text-[#1C1917]"}>
                    {balanceDue === 0 ? "₹0.00 (PAID)" : `₹${balanceDue.toLocaleString("en-IN")}`}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Executive Signatory Footer */}
          <footer className="mt-10 flex flex-col items-start justify-between gap-6 border-t border-[#1C1917]/15 pt-6 text-xs sm:flex-row sm:items-end print:flex-row print:items-end">
            <div className="flex items-center gap-3">
              <DikorSeal size={44} theme="print" />
              <div>
                <p className="font-bold text-[#1C1917]">DIKOR · A Brand of Qanimo</p>
                <p className="text-[11px] text-[#57534E]">
                  Handcrafted PLA 3D Miniatures &amp; Custom Gifting · Jalandhar, India
                </p>
              </div>
            </div>

            <div className="sm:text-right print:text-right">
              <p className="font-display text-lg font-bold text-[#1C1917]">Rajat Saini &amp; Sheetal</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
                Authorised Signatory · DIKOR · A Brand of Qanimo
              </p>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
