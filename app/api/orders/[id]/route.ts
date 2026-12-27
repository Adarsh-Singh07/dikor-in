import { manualDetails } from "@/lib/payment-policy";
import { mayAccess } from "@/lib/access";
import { validatePhotos } from "@/lib/private-media";
import { query } from "@/lib/pg";
import { NextRequest } from "next/server";
import { db, type OrderStatus } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { sendEmail, generateInvoiceEmailHtml } from "@/lib/email";
import { deleteMediaObject } from "@/lib/storage";

const STATUSES: OrderStatus[] = [
  "photos_received",
  "advance_paid",
  "in_production",
  "shipped",
  "delivered",
  "cancelled",
];

type Ctx = { params: Promise<{ id: string }> };

// GET /api/orders/[id]: supports admin, owner session, or exact query token
export async function GET(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  const token = req.nextUrl.searchParams.get("token");

  const order = await db.getOrder((await params).id);
  if (!order) return err("Order not found", 404);

  if(!mayAccess(me,order,token)) return err("Order access required",403);
  const paymentRow = (await query(
    "select txnid, mode, status, amount, raw, created_at from payments where order_id=$1 order by created_at desc limit 1",
    [order.id]
  ))?.rows[0];
  const payment = paymentRow
    ? {
        id: String(paymentRow.txnid || ""),
        mode: String(paymentRow.mode || ""),
        status: String(paymentRow.status || ""),
        amount: Number(paymentRow.amount) || 0,
        refundedPaise: Number(paymentRow.raw?.refunded_paise) || 0,
        refund: paymentRow.raw?.refund || null,
        createdAt: paymentRow.created_at,
      }
    : null;
  if(me?.role!=="admin") return json({order:{...order,studioNotes:""}, payment});
  const transaction=(await query("select raw from payments where order_id=$1 and mode='manual' and status='success' order by created_at desc limit 1",[order.id]))?.rows[0]?.raw;
  return json({order,transaction,payment});
}

// PATCH /api/orders/[id]: admin manages all fields; signed-in owner can attach/update reference photos
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);

  const order = await db.getOrder((await params).id);
  if (!order) return err("Order not found", 404);

  const isAdmin = me.role === "admin";
  if(!mayAccess(me,order)) return err("Forbidden",403);

  const body = await req.json().catch(() => ({}));

  // Non-admin order owner may update reference photos & photoKeys after sign-in
  if (!isAdmin) {
    if (!Array.isArray(body.photos)) {
      return err("Admin access required for order status updates", 403);
    }
    const cleanPhotos = body.photos
      .filter((p: unknown): p is string => typeof p === "string" && p.trim().length > 0)
      .slice(0, 12);
    if(!await validatePhotos(cleanPhotos,me.id,order.photos)) return err("Please upload your own order photos.",400);
    const cleanPhotoKeys=cleanPhotos.map((url:string)=>{
      const i=order.photos.indexOf(url);
      return i<0?url:order.photoKeys?.[i]||url;
    });
    const updatedOwnerOrder = await db.updateOrder(
      (await params).id,
      {
        userId: order.userId || me.id,
        photos: cleanPhotos,
        photoKeys: cleanPhotoKeys,
      },
      `Customer uploaded ${cleanPhotos.length} reference photo(s)`,
      me.name || me.email || "customer"
    );
    if (!updatedOwnerOrder) return err("Failed to update order photos", 500);
    return json({ order: {...updatedOwnerOrder,studioNotes:""} });
  }

  const patch: Record<string, unknown> = {};

  if (body.price !== undefined) {
    const p = Number(body.price);
    if (!Number.isFinite(p) || p < 0) return err("Enter a valid price (0 or higher)", 400);
    patch.totalPrice = Math.round(p);
  }
  if (body.timelineDays !== undefined) {
    const t = Number(body.timelineDays);
    if (!Number.isFinite(t) || t < 1 || t > 90) return err("Timeline must be 1-90 days", 400);
    patch.timelineDays = Math.round(t);
  }

  if (typeof body.studioNotes === "string") patch.studioNotes = body.studioNotes.slice(0, 1000);
  if (typeof body.trackingNumber === "string") patch.trackingNumber = body.trackingNumber;
  if (typeof body.courierPartner === "string") patch.courierPartner = body.courierPartner;
  if(body.balancePaid!==undefined||body.advancePaid!==undefined)return err("Use full payment confirmation.",400);
  const paid=order.advancePaid && (order.advancePct===100 || order.balancePaid);
  if(body.status==="advance_paid"){
    const transaction=manualDetails(body.transaction);
    if(!transaction)return err("Check the transaction details and date.",400);
    if(paid||order.status==="cancelled"||order.totalPrice<=0||body.expectedPrice!==order.totalPrice)
      return err("Refresh the order and confirm the price first.",409);
    const status=["photos_received","advance_pending","advance_paid"].includes(order.status)?"advance_paid":order.status;
    const event={at:new Date().toISOString(),status,by:"Studio",note:"Payment confirmed in full"};
    const result=await query(`WITH confirmed AS (
      UPDATE orders SET advance_paid=true,advance_pct=100,balance_paid=false,status=$2,
        updated_at=now(),events=coalesce(events,'[]'::jsonb)||$3::jsonb
      WHERE id=$1 AND price=$4 AND status=$5 AND advance_paid IS NOT DISTINCT FROM $6
        AND NOT (coalesce(advance_paid,false) AND (advance_pct=100 OR coalesce(balance_paid,false)))
      RETURNING id
    ), logged AS (
      INSERT INTO dikor_private.audit(action,actor,subject) SELECT 'manual payment',$7,id FROM confirmed
    )
    INSERT INTO payments(txnid,order_id,part,amount,status,mode,raw,created_at,updated_at)
    SELECT $8,id,'full',$9,'success','manual',$10::jsonb,now(),now() FROM confirmed RETURNING order_id`,
    [order.id,status,JSON.stringify([event]),order.totalPrice,order.status,order.advancePaid,me.id,
      "manual_"+crypto.randomUUID(),String(order.totalPrice-(order.advancePaid?order.advanceAmount:0)),JSON.stringify(transaction)]);
    if(result&&!result.rowCount)return err("Order changed. Refresh before confirming.",409);
    const updated=result?await db.getOrder(order.id):await db.updateOrder(order.id,{advancePaid:true,advancePct:100,status},event.note,"Studio");
    return json({order:updated,transaction});
  }

  if(body.status && body.status!==order.status){
    if(body.status==="cancelled" && !["photos_received","advance_pending","advance_paid"].includes(order.status))
      return err("Work has started. Cancellation is closed.",409);
    if(body.status==="in_production" && order.status!=="advance_paid" ||
       body.status==="shipped" && !["in_production","approval_shared","approved","changes_requested","balance_paid","balance_pending"].includes(order.status) ||
       body.status==="delivered" && order.status!=="shipped" || body.status==="photos_received")
      return err("Refresh the order and choose the next stage.",409);
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) return err("Invalid status", 400);
    patch.status = body.status as OrderStatus;
    if (body.status === "delivered" && order.status !== "delivered") {
      patch.deliveredAt = new Date().toISOString();
    }
  }
  if(["in_production","shipped","delivered"].includes(body.status) && (!paid||order.totalPrice<=0))
    return err("Confirm full payment before production.",409);
  if (order.advancePaid && patch.totalPrice !== undefined && patch.totalPrice !== order.totalPrice) return err("Paid orders cannot be repriced.",409);

  const eventNote = typeof body.note === "string" ? body.note.slice(0, 300) : undefined;
  await query("insert into dikor_private.audit(action,actor,subject) values($1,$2,$3)",["order edit: "+Object.keys(patch).join(",")+" "+(patch.status||""),me.id,order.id]);
  const updated = await db.updateOrder((await params).id, patch, eventNote, me.name || "admin");

  if (!updated) return err("Failed to update order", 500);

  const hostUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";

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
      console.error("Invoice delivery failed");
    }
  }

  return json({ order: updated });
}

// DELETE /api/orders/[id]: admin-only order cleanup
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin only", 403);

  const order = await db.getOrder((await params).id);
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

  await query("insert into dikor_private.audit(action,actor,subject) values($1,$2,$3)",["order delete",me.id,order.id]);
  const deleted = await db.deleteOrder((await params).id);
  if (!deleted) return err("Failed to delete order", 500);
  return json({ success: true });
}
