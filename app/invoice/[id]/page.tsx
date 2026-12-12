"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import BrandLogo, { DikorSeal } from "@/components/BrandLogo";
import { GoldButton, GhostButton } from "@/components/ui";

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
  city: string;
  totalPrice: number;
  advanceAmount: number;
  balanceAmount: number;
  advancePaid: boolean;
  balancePaid: boolean;
  trackingNumber: string | null;
  courierPartner: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function InvoicePage() {
  const params = useParams();
  const router = useRouter();
  const orderId = params.id as string;

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchOrder() {
      try {
        const token = new URLSearchParams(window.location.search).get("token") || "";
        const qs = token ? `?token=${encodeURIComponent(token)}` : "";
        const res = await fetch(`/api/orders/${orderId}${qs}`);
        const data = await res.json();
        if (data.order) {
          setOrder(data.order);
        }
      } catch (err) {
        console.error("Failed to load order for invoice:", err);
      } finally {
        setLoading(false);
      }
    }
    if (orderId) fetchOrder();
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <p className="text-sm font-semibold text-charcoal">Generating Branded DIKOR Invoice...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-cream flex flex-col items-center justify-center p-4">
        <h2 className="font-display text-2xl text-charcoal">Invoice Not Found</h2>
        <GhostButton className="mt-4" onClick={() => router.push("/")}>Return to DIKOR</GhostButton>
      </div>
    );
  }

  const invoiceNumber = `INV-${new Date(order.createdAt).getFullYear()}-${order.id.replace(/\D/g, "").slice(-4) || "1001"}`;
  const issueDate = new Date(order.updatedAt || order.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const advPaidAmt = order.advancePaid ? order.advanceAmount : 0;
  const balPaidAmt = order.balancePaid ? order.balanceAmount : 0;
  const balanceDue = Math.max(0, (order.totalPrice || 0) - advPaidAmt - balPaidAmt);
  const statusBadge =
    order.advancePaid && order.balancePaid
      ? "Paid in Full · Tax Invoice"
      : order.advancePaid
        ? "75% Advance Paid · Tax Invoice"
        : "Order Invoice";

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-8 px-4 print:p-0 print:bg-white text-charcoal">
      {/* Action Bar (hidden when printing) */}
      <div className="max-w-3xl mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex min-h-[44px] items-center px-3 text-xs font-semibold uppercase tracking-wider text-charcoal-muted hover:text-charcoal"
        >
          Back to Order
        </button>
        <div className="flex flex-wrap gap-3">
          <GhostButton onClick={() => window.print()} className="py-2 px-5 text-xs">
            Print Invoice
          </GhostButton>
          <GoldButton onClick={() => window.print()} className="py-2 px-5 text-xs">
            Download PDF
          </GoldButton>
        </div>
      </div>

      {/* Printable Invoice Sheet */}
      <div className="max-w-3xl mx-auto bg-white border border-charcoal/20 p-6 sm:p-12 print:border-none print:p-0 relative overflow-hidden">
        {/* Subtle Watermark Seal */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none">
          <DikorSeal size={480} />
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-gold/40 pb-8 gap-6">
          <div>
            <BrandLogo size="lg" theme="print" variant="full" href="" />
            <div className="mt-4 text-xs text-charcoal-soft space-y-0.5">
              <p className="font-semibold text-charcoal">DIKOR · A Brand of Qanimo</p>
              <p>Custom 3D Keepsakes &amp; Hand-Painted Miniatures</p>
              <p>Crafted by Rajat Saini &amp; Sheetal</p>
              <p>Studio: Jalandhar, Punjab, India · PIN 144001</p>
              <p>Email: Dikorgifts@gmail.com · WhatsApp: +91 98780 70123</p>
            </div>
          </div>

          <div className="sm:text-right space-y-1">
            <span className="inline-block px-3 py-1 border border-charcoal/20 bg-cream text-xs font-bold uppercase tracking-wider text-charcoal mb-2">
              {statusBadge}
            </span>
            <h1 className="font-display text-2xl font-bold text-charcoal">TAX INVOICE</h1>
            <p className="text-xs text-charcoal-soft">Invoice No: <strong className="text-charcoal">{invoiceNumber}</strong></p>
            <p className="text-xs text-charcoal-soft">Order ID: <strong>#{order.id}</strong></p>
            <p className="text-xs text-charcoal-soft">Date: <strong>{issueDate}</strong></p>
          </div>
        </div>

        {/* Bill To & Ship To */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-8 text-xs leading-relaxed">
          <div className="p-4 bg-cream/50 border border-charcoal/15">
            <h4 className="font-semibold text-charcoal uppercase tracking-wider text-[11px] mb-2">
              Billed To
            </h4>
            <p className="font-bold text-sm text-charcoal">{order.customerName}</p>
            {order.customerPhone && <p className="text-charcoal-soft">Phone: {order.customerPhone}</p>}
            {order.customerEmail && <p className="text-charcoal-soft">Email: {order.customerEmail}</p>}
            <p className="text-charcoal-soft">Destination: {order.city || "Pan-India"}</p>
          </div>

          <div className="p-4 bg-cream/50 border border-charcoal/15">
            <h4 className="font-semibold text-charcoal uppercase tracking-wider text-[11px] mb-2">
              Shipping &amp; Packaging Details
            </h4>
            <p className="font-bold text-sm text-charcoal">Insured Pan-India Express Delivery (11-17 days)</p>
            <p className="text-charcoal-soft">Carrier: {order.courierPartner || "BlueDart Express"}</p>
            <p className="text-charcoal-soft">
              Tracking AWB: {order.trackingNumber ? <strong>{order.trackingNumber}</strong> : "Assigned at dispatch"}
            </p>
            <p className="text-charcoal-soft">Packaging: Insured cushioned protective packaging (no wooden box, no plinth base)</p>
          </div>
        </div>

        {/* Itemized Table */}
        <div className="my-8 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[540px]">
            <thead>
              <tr className="border-b-2 border-charcoal/80 text-charcoal font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-2">Item Description</th>
                <th className="py-3 px-2">Scale / Size</th>
                <th className="py-3 px-2">Free Personalised Name</th>
                <th className="py-3 px-2 text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              <tr>
                <td className="py-4 px-2">
                  <p className="font-bold text-sm text-charcoal">{order.title}</p>
                  <p className="text-[11px] text-charcoal-muted">
                    PLA 3D Print + Hand-Painted Finish in acrylic, sealed with protective studio coat. Base sold separately under Gifting.
                  </p>
                </td>
                <td className="py-4 px-2 font-medium">{order.size}</td>
                <td className="py-4 px-2 italic text-charcoal-soft">
                  {order.tagText || order.subjectName ? `"${order.tagText || order.subjectName}" (Included free)` : "Included free"}
                </td>
                <td className="py-4 px-2 text-right font-bold text-sm">
                  {order.totalPrice ? `₹${order.totalPrice.toLocaleString("en-IN")}` : "Quoted on WhatsApp"}
                </td>
              </tr>
              <tr>
                <td className="py-3 px-2 font-medium">Insured Pan-India Courier &amp; Cushioned Packaging</td>
                <td className="py-3 px-2">11-17 days</td>
                <td className="py-3 px-2">Complimentary</td>
                <td className="py-3 px-2 text-right font-bold text-emerald-700">FREE (₹0.00)</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Payment Breakdown */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-8 pt-4 border-t border-charcoal/15">
          <div className="max-w-xs text-[11px] text-charcoal-soft space-y-1">
            <p className="font-semibold text-charcoal uppercase tracking-wider text-[10px]">Payment Terms &amp; Craft Guarantee</p>
            <p>1. Split payment model: 75% advance reservation deposit + 25% balance after 360-degree craft video approval.</p>
            <p>2. Crafted in PLA and hand-painted to order from client reference photos. 48-hour unboxing damage replacement covered.</p>
          </div>

          <div className="w-full sm:w-72 bg-cream/50 p-4 border border-charcoal/15 space-y-2 text-xs">
            <div className="flex justify-between text-charcoal">
              <span>Gross Total:</span>
              <span className="font-semibold">₹{(order.totalPrice || 0).toLocaleString("en-IN")}</span>
            </div>
            <div className="flex justify-between text-emerald-800">
              <span>75% Advance {order.advancePaid ? "Paid" : "Pending"}:</span>
              <span className="font-semibold">{order.advancePaid ? `-₹${advPaidAmt.toLocaleString("en-IN")}` : `₹${(order.advanceAmount || 0).toLocaleString("en-IN")}`}</span>
            </div>
            <div className="flex justify-between text-emerald-800">
              <span>25% Balance {order.balancePaid ? "Paid" : "Pending"}:</span>
              <span className="font-semibold">{order.balancePaid ? `-₹${balPaidAmt.toLocaleString("en-IN")}` : `₹${(order.balanceAmount || 0).toLocaleString("en-IN")}`}</span>
            </div>
            <hr className="border-charcoal/15 my-2" />
            <div className="flex justify-between text-base font-bold text-charcoal">
              <span>Balance Due:</span>
              <span className={balanceDue === 0 ? "text-emerald-700" : "text-charcoal"}>
                {balanceDue === 0 ? "₹0.00 (PAID)" : `₹${balanceDue.toLocaleString("en-IN")}`}
              </span>
            </div>
          </div>
        </div>

        {/* Signatures & Seal */}
        <div className="mt-12 pt-8 border-t border-charcoal/15 flex flex-col sm:flex-row justify-between items-end gap-6 text-xs text-charcoal-soft">
          <div className="flex items-center gap-3">
            <DikorSeal size={48} theme="print" />
            <div>
              <p className="font-bold text-charcoal">DIKOR · A Brand of Qanimo</p>
              <p className="text-[10px] text-charcoal-muted">Verified Authentic PLA 3D Hand-Painted Keepsake</p>
            </div>
          </div>

          <div className="text-right">
            <div className="font-display text-lg text-charcoal font-bold mb-1">
              Rajat Saini &amp; Sheetal
            </div>
            <p className="text-[10px] uppercase tracking-widest text-charcoal-muted">Authorized Signatory · DIKOR (Qanimo)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
