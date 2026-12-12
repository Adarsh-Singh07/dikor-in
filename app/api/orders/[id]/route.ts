import { NextRequest } from "next/server";
import { db, type OrderStatus } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { sendEmail, sendStatusUpdateEmail, generateInvoiceEmailHtml } from "@/lib/email";
import { deleteMediaObject } from "@/lib/storage";

const STATUSES: OrderStatus[] = [
  "photos_received",
  "advance_pending",
  "advance_paid",
  "in_production",
  "approval_shared",
  "changes_requested",
  "approved",
  "balance_pending",
  "balance_paid",
  "shipped",
  "delivered",
  "cancelled",
];

type Ctx = { params: { id: string } };

// GET /api/orders/[id]: supports admin, owner session, or exact query token
export async function GET(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  const token = req.nextUrl.searchParams.get("token");

  const order = await db.getOrder(params.id);
  if (!order) return err("Order not found", 404);

  const isAdmin = me?.role === "admin";
  const isOwner = Boolean(
    me &&
      (me.id === order.userId ||
        (order.customerEmail &&
          me.email &&
          me.email.toLowerCase() === order.customerEmail.toLowerCase()))
  );
  const isTokenMatch = Boolean(token && order.trackingToken === token);

  if (!isAdmin && !isOwner && !isTokenMatch) {
    return err("Unauthorized to view this order", 403);
  }

  return json({ order });
}

// PATCH /api/orders/[id]: admin manages all fields; signed-in owner can attach/update reference photos
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);

  const order = await db.getOrder(params.id);
  if (!order) return err("Order not found", 404);

  const isAdmin = me.role === "admin";
  const isOwner = Boolean(
    me.id === order.userId ||
      (order.customerEmail &&
        me.email &&
        me.email.toLowerCase() === order.customerEmail.toLowerCase())
  );

  if (!isAdmin && !isOwner) return err("Forbidden", 403);

  const body = await req.json().catch(() => ({}));

  // Non-admin order owner may update reference photos & photoKeys after sign-in
  if (!isAdmin) {
    if (!Array.isArray(body.photos)) {
      return err("Admin access required for order status updates", 403);
    }
    const cleanPhotos = body.photos
      .filter((p: unknown): p is string => typeof p === "string" && p.trim().length > 0)
      .slice(0, 12);
    const cleanPhotoKeys = Array.isArray(body.photoKeys)
      ? body.photoKeys
          .filter((k: unknown): k is string => typeof k === "string" && k.trim().length > 0)
          .slice(0, 12)
      : order.photoKeys || [];

    const updatedOwnerOrder = await db.updateOrder(
      params.id,
      {
        userId: order.userId || me.id,
        photos: cleanPhotos,
        photoKeys: cleanPhotoKeys,
      },
      `Customer uploaded ${cleanPhotos.length} reference photo(s)`,
      me.name || me.email || "customer"
    );
    if (!updatedOwnerOrder) return err("Failed to update order photos", 500);
    return json({ order: updatedOwnerOrder });
  }

  const patch: Record<string, unknown> = {};

  if (body.price !== undefined) {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p < 0) return err("Enter a valid price (0 or higher)", 400);
    patch.totalPrice = Math.round(p);
  }
  if (body.advancePct !== undefined) {
    const a = Number(body.advancePct);
    if (Number.isFinite(a) && a >= 10 && a <= 100) {
      patch.advancePct = Math.round(a);
    }
  }
  if (body.timelineDays !== undefined) {
    const t = Number(body.timelineDays);
    if (!Number.isFinite(t) || t < 1 || t > 90) return err("Timeline must be 1-90 days", 400);
    patch.timelineDays = Math.round(t);
  }

  if (body.approvalVideoUrl === null || typeof body.approvalVideoUrl === "string") {
    patch.approvalVideoUrl = body.approvalVideoUrl;
  }
  if (body.proofVideoPath === null || typeof body.proofVideoPath === "string") {
    patch.proofVideoPath = body.proofVideoPath;
  }
  if (body.proofVideoProvider === null || typeof body.proofVideoProvider === "string") {
    patch.proofVideoProvider = body.proofVideoProvider;
  }
  if (typeof body.studioNotes === "string") patch.studioNotes = body.studioNotes.slice(0, 1000);
  if (typeof body.trackingNumber === "string") patch.trackingNumber = body.trackingNumber;
  if (typeof body.courierPartner === "string") patch.courierPartner = body.courierPartner;
  if (Array.isArray(body.approvalPhotos)) patch.approvalPhotos = body.approvalPhotos;
  if (body.advancePaid !== undefined) patch.advancePaid = Boolean(body.advancePaid);
  if (body.balancePaid !== undefined) patch.balancePaid = Boolean(body.balancePaid);

  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return err("Invalid status", 400);
    patch.status = body.status as OrderStatus;
    if (body.status === "delivered" && order.status !== "delivered") {
      patch.deliveredAt = new Date().toISOString();
    }
  }

  const eventNote = typeof body.note === "string" ? body.note.slice(0, 300) : undefined;
  const updated = await db.updateOrder(params.id, patch, eventNote, me.name || "admin");

  if (!updated) return err("Failed to update order", 500);

  const hostUrl = req.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
  const trackingUrl = `${hostUrl}/dashboard/orders/${updated.id}?token=${updated.trackingToken}`;

  // Send approval video or shipping notifications when status changes
  if (
    updated.customerEmail &&
    patch.status &&
    patch.status !== order.status &&
    (patch.status === "approval_shared" || patch.status === "shipped")
  ) {
    sendStatusUpdateEmail({
      to: updated.customerEmail,
      customerName: updated.customerName,
      orderId: updated.id,
      title: updated.title,
      status: patch.status as string,
      note: eventNote,
      courierPartner: updated.courierPartner,
      trackingNumber: updated.trackingNumber,
      trackingUrl,
    }).catch((mailErr) => console.error("Status notification email failed:", mailErr));
  }

  // Automated invoice generation & dispatch on delivery
  if (patch.status === "delivered" && order.status !== "delivered") {
    try {
      const invoice = await db.createInvoice(updated);
      if (updated.customerEmail) {
        const invoiceUrl = `${hostUrl}/invoice/${updated.id}?token=${updated.trackingToken}`;
        const emailHtml = generateInvoiceEmailHtml({
          customerName: updated.customerName,
          orderId: updated.id,
          invoiceNumber: invoice.invoiceNumber,
          totalPrice: updated.totalPrice,
          advancePaid: updated.advanceAmount,
          balancePaid: updated.balanceAmount,
          items: [{ title: updated.title, size: updated.size, price: updated.totalPrice }],
          invoiceUrl,
        });

        await sendEmail({
          to: updated.customerEmail,
          subject: `Your DIKOR Keepsake is Delivered. Tax Invoice ${invoice.invoiceNumber}`,
          html: emailHtml,
        });
      }
    } catch (invErr) {
      console.error("Automated invoice error on delivery:", invErr);
    }
  }

  return json({ order: updated });
}

// DELETE /api/orders/[id]: admin-only order cleanup
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin only", 403);

  const order = await db.getOrder(params.id);
  if (!order) return err("Order not found", 404);

  // Best-effort cleanup of stored media files
  if (order.proofVideoPath && order.proofVideoProvider !== "external") {
    try {
      await deleteMediaObject(order.proofVideoProvider || null, order.proofVideoPath);
    } catch {
      // Ignore storage delete errors during order removal
    }
  }
  if (Array.isArray(order.photoKeys)) {
    for (const key of order.photoKeys) {
      if (!key) continue;
      try {
        await deleteMediaObject(null, key);
      } catch {
        // Ignore storage delete errors during order removal
      }
    }
  }

  const deleted = await db.deleteOrder(params.id);
  if (!deleted) return err("Failed to delete order", 500);
  return json({ success: true });
}
