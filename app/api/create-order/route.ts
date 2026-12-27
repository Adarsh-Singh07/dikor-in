import { mayAccess } from "@/lib/access";
import { getPgPool } from "@/lib/pg";
import { limitRequest } from "@/lib/rate-limit";
import { NextRequest } from "next/server";
import { db } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { getRazorpayClient, isRazorpayAuthFailure } from "@/lib/razorpay";

interface CreateOrderBody {
  amount?: unknown;
  currency?: unknown;
  receipt?: unknown;
  orderId?: unknown;
  paymentType?: unknown;
  type?: unknown;
  trackingToken?: unknown;
}

// POST /api/create-order
export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"create-order",30,600);
  if (quota) return quota;

  let body: CreateOrderBody;
  try {
    body = (await req.json()) as CreateOrderBody;
  } catch {
    return err("Invalid JSON request body", 400);
  }

  if (!body || typeof body !== "object") {
    return err("Invalid request payload", 400);
  }

  let amountInPaise: number;
  let currency =
    typeof body.currency === "string" && body.currency.trim()
      ? body.currency.trim().toUpperCase()
      : "INR";
  let receipt =
    typeof body.receipt === "string" && body.receipt.trim()
      ? body.receipt.trim().slice(0, 40)
      : `dkr_${Date.now()}`.slice(0, 40);
  const notes: Record<string, string> = {};

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";

  if (orderId) {
    const [me, order] = await Promise.all([
      getSessionUser(req),
      db.getOrderPaymentMeta(orderId),
    ]);
    if (!order) return err("Order not found", 404);

    const token =
      typeof body.trackingToken === "string" ? body.trackingToken.trim() : "";
    if (order.id!==orderId || !mayAccess(me,order,token)) return err("Order access required",403);

    if (order.status === "cancelled") {
      return err("This order has been cancelled", 400);
    }

    if (currency !== "INR") {
      return err("DIKOR orders only support INR currency", 400);
    }

    if (!order.totalPrice || order.totalPrice < 1) {
      return err("Price isn't set yet. Our studio will confirm on WhatsApp.", 400);
    }

    const rawType = body.paymentType ?? body.type;
    if ((rawType && rawType!=="full") || order.advancePct!==100) return err("Full payment only.",400);
    if (order.advancePaid) return err("Payment unavailable.",409);
    const payType="full";
    const amountInr=order.totalPrice;
    amountInPaise = Math.round(amountInr * 100);
    if (amountInPaise < 100) {
      return err("Minimum payable amount is 100 paise (₹1)", 400);
    }

    receipt = crypto.randomUUID();
    notes.dikor_order_id = order.id;
    notes.payment_type = payType;
    if (order.customerName) notes.customer_name = order.customerName.slice(0, 120);
    if (order.customerEmail) notes.customer_email = order.customerEmail.slice(0, 120);
    if (order.title) notes.item_title = order.title.slice(0, 120);
    notes.amount_inr = String(order.totalPrice);
  } else {
    return err("Select a DIKOR order first.",400);
  }

  try {
    const pool=getPgPool();
    if(!pool) return err("Checkout unavailable",503);
    const razorpay = getRazorpayClient();
    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency,
      receipt,
      ...(Object.keys(notes).length > 0 ? { notes } : {}),
    });

    if (Number(rzpOrder.amount)!==amountInPaise || rzpOrder.currency!=="INR") return err("Checkout mismatch",502);
    await pool.query("insert into dikor_private.checkout(provider_order,order_id,stage,paise) values($1,$2,$3,$4)",[rzpOrder.id,orderId,"advance",amountInPaise]);
    return json({
      order_id: rzpOrder.id,
      amount: Number(rzpOrder.amount),
      currency: rzpOrder.currency,
    });
  } catch (error) {
    if (isRazorpayAuthFailure(error)) {
      console.error("Razorpay authentication failed");
      return err("Razorpay authentication failed", 401);
    }
    console.error("Razorpay order creation failed");
    return err("Failed to create Razorpay order", 500);
  }
}
