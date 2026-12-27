import { NextRequest } from "next/server";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { db } from "@/lib/store";
import { query } from "@/lib/pg";
import { getRazorpayClient } from "@/lib/razorpay";
import { settle } from "@/lib/settlement";

const REFUNDABLE_STATUSES = ["photos_received", "advance_pending", "advance_paid", "balance_pending", "balance_paid"];

type Ctx = { params: Promise<{ id: string }> };

// POST /api/admin/orders/[id]/refund
// Initiates a Razorpay refund only before PLA printing starts.
export async function POST(req: NextRequest, { params }: Ctx) {
  const me = await getSessionUser(req);
  if (!me || me.role !== "admin") return err("Admin access required", 403);

  const { id } = await params;
  const order = await db.getOrder(id);
  if (!order) return err("Order not found", 404);

  if (!REFUNDABLE_STATUSES.includes(order.status)) {
    return err("PLA printing has already started. Refunds are disabled for this order.", 409);
  }

  const body = await req.json().catch(() => ({}));
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 200) : "Studio initiated refund";

  const checkoutRow = (
    await query(
      "select provider_order, payment_id, paise, refunded_paise from dikor_private.checkout where order_id=$1 and payment_id is not null order by captured_at desc nulls last limit 1",
      [order.id]
    )
  )?.rows[0];

  if (!checkoutRow?.payment_id || !checkoutRow?.provider_order) {
    return err("No captured Razorpay payment found for this order.", 404);
  }

  const totalPaise = Number(checkoutRow.paise) || 0;
  const alreadyRefunded = Number(checkoutRow.refunded_paise) || 0;
  const remainingPaise = totalPaise - alreadyRefunded;
  if (remainingPaise <= 0) {
    return err("This payment has already been refunded in full.", 409);
  }

  const requestedInr = body?.amountInr !== undefined ? Number(body.amountInr) : null;
  const refundPaise =
    requestedInr !== null && Number.isFinite(requestedInr) && requestedInr > 0
      ? Math.round(requestedInr * 100)
      : remainingPaise;

  if (refundPaise < 100 || refundPaise > remainingPaise) {
    return err(`Refund amount must be between ₹1 and ₹${(remainingPaise / 100).toFixed(2)}.`, 400);
  }

  try {
    const rzp = getRazorpayClient();
    const refund = await rzp.payments.refund(checkoutRow.payment_id, {
      amount: refundPaise,
      speed: "normal",
      notes: {
        dikor_order_id: order.id,
        reason,
        initiated_by: me.email || me.id,
      },
    });

    const refundAny = refund as unknown as {
      id?: string;
      status?: string;
      speed_processed?: string;
      speed_requested?: string;
      acquirer_data?: { arn?: string; rrn?: string };
      created_at?: number;
    };
    const refundMeta = {
      id: refundAny.id || null,
      status: refundAny.status || "pending",
      speed: refundAny.speed_processed || refundAny.speed_requested || "normal",
      amountPaise: refundPaise,
      arn: refundAny.acquirer_data?.arn || refundAny.acquirer_data?.rrn || null,
      createdAt: refundAny.created_at
        ? new Date(refundAny.created_at * 1000).toISOString()
        : new Date().toISOString(),
    };
    await query(
      "update payments set raw=coalesce(raw,'{}'::jsonb)||jsonb_build_object('refund',$2::jsonb), updated_at=now() where txnid=$1",
      [checkoutRow.payment_id, JSON.stringify(refundMeta)]
    );

    await query(
      "insert into dikor_private.audit(action,actor,subject) values($1,$2,$3)",
      [`refund_initiated_${refundPaise}`, me.id, checkoutRow.payment_id]
    );

    // Sync state immediately (webhook will reconcile idempotently as well)
    await settle(checkoutRow.provider_order, checkoutRow.payment_id).catch(() => {});

    const refreshed = await db.getOrder(order.id);
    const paymentRow = (
      await query(
        "select txnid, mode, status, amount, raw, created_at from payments where txnid=$1 limit 1",
        [checkoutRow.payment_id]
      )
    )?.rows[0];

    return json({
      success: true,
      refundId: refund.id,
      refundAmount: refundPaise / 100,
      order: refreshed,
      payment: paymentRow
        ? {
            id: paymentRow.txnid,
            mode: paymentRow.mode,
            status: paymentRow.status,
            amount: Number(paymentRow.amount) || 0,
            refundedPaise: Number(paymentRow.raw?.refunded_paise) || refundPaise + alreadyRefunded,
            refund: paymentRow.raw?.refund || refundMeta,
            createdAt: paymentRow.created_at,
          }
        : null,
    });
  } catch (e) {
    const msg =
      (e as { error?: { description?: string }; message?: string })?.error?.description ||
      (e instanceof Error ? e.message : "Razorpay refund failed");
    console.error("[admin/refund] failed:", msg);
    return err(msg, 502);
  }
}
