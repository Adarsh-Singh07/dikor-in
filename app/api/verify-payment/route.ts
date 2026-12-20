import { NextRequest } from "next/server";
import { db, advanceAmount, balanceAmount } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import {
  getRazorpayClient,
  getRazorpayConfig,
  isRazorpayAuthFailure,
  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { sendPaymentReceiptEmail } from "@/lib/email";

interface VerifyPaymentBody {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
  orderId?: unknown;
  paymentType?: unknown;
  type?: unknown;
  trackingToken?: unknown;
}

// POST /api/verify-payment
export async function POST(req: NextRequest) {
  let body: VerifyPaymentBody;
  try {
    body = (await req.json()) as VerifyPaymentBody;
  } catch {
    return err("Invalid JSON request body", 400);
  }

  if (!body || typeof body !== "object") {
    return err("Invalid request payload", 400);
  }

  const razorpayOrderId =
    typeof body.razorpay_order_id === "string" ? body.razorpay_order_id.trim() : "";
  const razorpayPaymentId =
    typeof body.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
  const razorpaySignature =
    typeof body.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return err(
      "Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature are required",
      400
    );
  }

  const { keySecret } = getRazorpayConfig();
  if (!keySecret) {
    return err("Razorpay secret is not configured", 500);
  }

  const isValid = verifyRazorpaySignature({
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    signature: razorpaySignature,
    keySecret,
  });

  if (!isValid) {
    return err("Invalid payment signature", 400);
  }

  const orderId = typeof body.orderId === "string" ? body.orderId.trim() : "";
  if (!orderId) {
    return json({
      success: true,
      verified: true,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
    });
  }

  const [me, order, existingPayment] = await Promise.all([
    getSessionUser(req),
    db.getOrderPaymentMeta(orderId),
    db.findPaymentByTransactionId(razorpayPaymentId),
  ]);
  if (!order) {
    return err("Order not found", 404);
  }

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
    return err("Unauthorized to update payment for this order", 403);
  }

  if (order.status === "cancelled") {
    return err("Cannot apply payment to a cancelled order", 400);
  }

  const rawType = body.paymentType ?? body.type;
  const payType = rawType === "balance" ? "balance" : "advance";

  const paymentPart = payType==="advance" && order.advancePct===100 ? "full" : payType;
  if (
    existingPayment &&
    (existingPayment.orderId !== order.id || (existingPayment.paymentType !== paymentPart && existingPayment.paymentType !== payType))
  ) {
    return err("This Razorpay payment has already been applied to another order", 409);
  }

  if (payType === "advance" && order.advancePaid) {
    const fullOrder = await db.getOrder(order.id);
    return json({
      success: true,
      verified: true,
      alreadyPaid: true,
      order: fullOrder ?? order,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
    });
  }

  if (payType === "balance" && order.balancePaid) {
    const fullOrder = await db.getOrder(order.id);
    return json({
      success: true,
      verified: true,
      alreadyPaid: true,
      order: fullOrder ?? order,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
    });
  }

  if (payType === "balance" && !order.advancePaid && advanceAmount(order) > 0) {
    return err("No payment is due at this stage.", 400);
  }

  const amountInr =
    payType === "advance" ? advanceAmount(order) : balanceAmount(order);
  const expectedAmountPaise = Math.round(amountInr * 100);
  if (expectedAmountPaise < 100) {
    return err("Order payable amount is invalid", 400);
  }

  // Bind the verified Razorpay order_id to this DIKOR order, payment stage, and exact amount
  try {
    const razorpay = getRazorpayClient();
    const rzpOrder = await razorpay.orders.fetch(razorpayOrderId);
    const rzpNotes = (rzpOrder.notes || {}) as Record<string, unknown>;
    const noteOrderId =
      typeof rzpNotes.dikor_order_id === "string" ? rzpNotes.dikor_order_id : "";
    const notePayType =
      typeof rzpNotes.payment_type === "string" ? rzpNotes.payment_type : "";
    const rzpCurrency = (rzpOrder.currency || "").toUpperCase();

    if (
      noteOrderId !== order.id ||
      notePayType !== payType ||
      Number(rzpOrder.amount) !== expectedAmountPaise ||
      rzpCurrency !== "INR"
    ) {
      return err(
        "Razorpay order details do not match this DIKOR order amount or payment stage",
        400
      );
    }
  } catch (error) {
    if (isRazorpayAuthFailure(error)) {
      return err("Razorpay authentication failed", 401);
    }
    const statusCode =
      error && typeof error === "object" && "statusCode" in error
        ? Number((error as { statusCode?: number }).statusCode)
        : 500;
    if (statusCode === 400 || statusCode === 404) {
      return err("Invalid Razorpay order reference for this DIKOR order", 400);
    }
    console.error("Razorpay order fetch error during verification:", error);
    return err("Could not verify Razorpay order details", 500);
  }

  await db.recordPayment({
    orderId: order.id,
    paymentType: paymentPart,
    amount: amountInr,
    gateway: "razorpay",
    transactionId: razorpayPaymentId,
  });

  const updated =
    payType === "advance"
      ? await db.updateOrder(
          order.id,
          {
            status: "advance_paid",
            advancePaid: true,
          },
          `Payment of ₹${amountInr.toLocaleString("en-IN")} verified via Razorpay (${razorpayPaymentId})`,
          order.customerName || "customer"
        )
      : await db.updateOrder(
          order.id,
          {
            status: "balance_paid",
            balancePaid: true,
          },
          `Payment of ₹${amountInr.toLocaleString("en-IN")} verified via Razorpay (${razorpayPaymentId}). Preparing for dispatch.`,
          order.customerName || "customer"
        );

  if (updated?.customerEmail) {
    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
    const trackingUrl = `${origin}/dashboard/orders/${updated.id}?token=${updated.trackingToken}`;
    sendPaymentReceiptEmail({
      to: updated.customerEmail,
      customerName: updated.customerName,
      orderId: updated.id,
      title: updated.title,
      paymentType: paymentPart,
      amount: amountInr,
      transactionId: razorpayPaymentId,
      trackingUrl,
    }).catch((mailErr) => console.error("Payment receipt email failed:", mailErr));
  }

  return json({
    success: true,
    verified: true,
    order: updated,
    razorpay_order_id: razorpayOrderId,
    razorpay_payment_id: razorpayPaymentId,
  });
}
