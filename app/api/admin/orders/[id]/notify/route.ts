import { NextRequest } from "next/server";
import { db } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { sendCustomCustomerEmail } from "@/lib/email";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin only", 403);

  const order = await db.getOrder(params.id);
  if (!order) return err("Order not found", 404);

  if (!order.customerEmail) {
    return err("This order does not have a customer email address.", 400);
  }

  const body = await req.json().catch(() => ({}));
  const subject = typeof body.subject === "string" ? body.subject.trim().slice(0, 160) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 3000) : "";
  const actionLabel =
    typeof body.actionLabel === "string" && body.actionLabel.trim()
      ? body.actionLabel.trim().slice(0, 60)
      : "Open Order Dashboard";

  if (!subject) return err("Email subject is required", 400);
  if (!message) return err("Email message is required", 400);

  const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
  const actionUrl = `${origin}/dashboard/orders/${order.id}?token=${order.trackingToken}`;

  const mailRes = await sendCustomCustomerEmail({
    to: order.customerEmail,
    customerName: order.customerName,
    orderId: order.id,
    subject,
    messageBody: message,
    actionUrl,
    actionLabel,
  });

  if (!mailRes.success) {
    console.error(`[admin notify] resend failed for ${order.customerEmail}:`, mailRes.error);
    return err(
      "The email provider rejected this send. Check the server logs for the provider message.",
      502
    );
  }

  const updated = await db.updateOrder(
    params.id,
    {},
    `Studio email sent to ${order.customerEmail}: "${subject}"`,
    me.name || "admin"
  );

  return json({
    success: true,
    order: updated || order,
    mock: Boolean(mailRes.mock),
  });
}
