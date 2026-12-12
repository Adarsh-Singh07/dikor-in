import { NextRequest } from "next/server";
import { db, advanceAmount, balanceAmount } from "@/lib/store";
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
    const isAdmin = me?.role === "admin";
    const isOwner = Boolean(
      me &&
        (me.id === order.userId ||
          (order.customerEmail &&
            me.email &&
            me.email.toLowerCase() === order.customerEmail.toLowerCase()))
    );
    const isTokenMatch = Boolean(
      token && (order.trackingToken === token || order.id === token)
    );
    const isGuestOrder = !order.userId || order.userId === "u_guest";

    if (!isAdmin && !isOwner && !isTokenMatch && !isGuestOrder) {
      return err("Unauthorized to pay for this order", 403);
    }

    if (order.status === "cancelled") {
      return err("This order has been cancelled", 400);
    }

    if (currency !== "INR") {
      return err("DIKOR orders only support INR currency", 400);
    }

    if (!order.totalPrice || order.totalPrice < 100) {
      return err("Price isn't set yet. Our studio will confirm on WhatsApp.", 400);
    }

    const rawType = body.paymentType ?? body.type;
    const payType = rawType === "balance" ? "balance" : "advance";

    if (payType === "advance" && order.advancePaid) {
      return err("Advance already paid", 400);
    }
    if (payType === "balance") {
      if (order.balancePaid) {
        return err("Balance already paid", 400);
      }
      if (!order.advancePaid && advanceAmount(order) > 0) {
        return err("75% advance must be paid before clearing the final balance", 400);
      }
    }

    const amountInr =
      payType === "advance" ? advanceAmount(order) : balanceAmount(order);
    amountInPaise = Math.round(amountInr * 100);
    if (amountInPaise < 100) {
      return err("Minimum payable amount is 100 paise (₹1)", 400);
    }

    receipt = (
      typeof body.receipt === "string" && body.receipt.trim()
        ? body.receipt.trim()
        : `${order.id}_${payType}`
    ).slice(0, 40);
    notes.dikor_order_id = order.id;
    notes.payment_type = payType;
  } else {
    const parsedAmount = Number(body.amount);
    if (
      !Number.isFinite(parsedAmount) ||
      !Number.isInteger(parsedAmount) ||
      parsedAmount < 100
    ) {
      return err("Amount must be an integer of at least 100 paise", 400);
    }
    amountInPaise = parsedAmount;
  }

  try {
    const razorpay = getRazorpayClient();
    const rzpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency,
      receipt,
      ...(Object.keys(notes).length > 0 ? { notes } : {}),
    });

    return json({
      order_id: rzpOrder.id,
      amount: Number(rzpOrder.amount),
      currency: rzpOrder.currency,
    });
  } catch (error) {
    if (isRazorpayAuthFailure(error)) {
      console.error("Razorpay authentication failure:", error);
      return err("Razorpay authentication failed", 401);
    }
    console.error("Razorpay create-order error:", error);
    return err("Failed to create Razorpay order", 500);
  }
}
