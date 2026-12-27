import { NextRequest } from "next/server";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { mayAccess } from "@/lib/access";
import { db } from "@/lib/store";
import { query } from "@/lib/pg";

type Ctx = { params: Promise<{ id: string }> };

// POST /api/orders/[id]/cancel
// Unpaid orders: customer can cancel directly.
// Paid orders (before PLA printing starts): records a cancellation request for studio review.
export async function POST(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const token = typeof body?.trackingToken === "string" ? body.trackingToken.trim() : null;
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";

  const order = await db.getOrder(id);
  if (!order) return err("Order not found", 404);
  if (!mayAccess(me, order, token)) return err("Order access required", 403);

  if (order.status === "cancelled") {
    return json({ order, mode: "already_cancelled" });
  }
  if (["in_production", "approval_shared", "changes_requested", "approved", "shipped", "delivered"].includes(order.status)) {
    return err("PLA printing has already started. Cancellation is no longer available.", 409);
  }

  const paid = order.advancePaid && (order.advancePct === 100 || order.balancePaid);
  const actor = me?.name || me?.email || order.customerName || "Customer";

  if (!paid) {
    const updated = await db.updateOrder(
      order.id,
      { status: "cancelled" },
      reason ? `Cancelled by customer: ${reason}` : "Cancelled by customer before payment",
      actor
    );
    await query(
      "insert into dikor_private.audit(action,actor,subject) values('customer_cancelled',$1,$2)",
      [me?.id || "guest", order.id]
    ).catch(() => {});
    return json({ order: updated ? { ...updated, studioNotes: "" } : null, mode: "cancelled" });
  }

  // Paid order before printing: record cancellation request event
  const alreadyRequested = Array.isArray(order.events) &&
    order.events.some((ev) => /cancellation requested/i.test(ev.note || ""));
  if (alreadyRequested) {
    return json({ order: { ...order, studioNotes: "" }, mode: "already_requested" });
  }

  const note = reason
    ? `Cancellation requested by customer: ${reason}`
    : "Cancellation requested by customer (awaiting studio review & refund)";
  const updated = await db.updateOrder(order.id, {}, note, actor);
  await query(
    "insert into dikor_private.audit(action,actor,subject) values('cancellation_requested',$1,$2)",
    [me?.id || "guest", order.id]
  ).catch(() => {});
  return json({ order: updated ? { ...updated, studioNotes: "" } : null, mode: "requested" });
}
