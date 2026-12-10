export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export interface EmailSendResult {
  success: boolean;
  id?: string;
  mock?: boolean;
  error?: string;
}

function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function baseEmailShell(params: {
  heading: string;
  pretitle: string;
  bodyHtml: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(params.heading)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#FAF5EC;color:#1C1917;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5D7C3;">
    <div style="background:#1C1917;padding:28px 32px;color:#FAF5EC;">
      <p style="margin:0;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#C9A227;font-weight:700;">DIKOR · Jalandhar</p>
      <p style="margin:8px 0 0 0;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#D6D3D1;">${escapeHtml(params.pretitle)}</p>
      <h1 style="margin:6px 0 0 0;font-size:24px;font-weight:600;color:#FAF5EC;font-family:Georgia,serif;">${escapeHtml(params.heading)}</h1>
    </div>
    <div style="padding:28px 32px;font-size:14px;line-height:1.6;color:#292524;">
      ${params.bodyHtml}
    </div>
    <div style="padding:20px 32px;border-top:1px solid #EFE6D8;font-size:12px;color:#78716C;background:#FDFBF7;">
      <p style="margin:0 0 4px 0;">DIKOR Studio · Custom 3D Keepsakes · dikor.in</p>
      <p style="margin:0;">WhatsApp: +91 98780 70123 · Instagram: @dikor_in</p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmail({ to, subject, html }: EmailPayload): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() || "";
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || "DIKOR Studio <orders@dikor.in>";

  if (!to || !to.includes("@")) {
    return { success: false, error: "Invalid recipient email address" };
  }

  if (!apiKey || apiKey.startsWith("re_placeholder")) {
    console.log(`[Resend Not Configured - Skipped Live Send] to=${to} subject="${subject}"`);
    return { success: true, mock: true, id: `resend_pending_${Date.now()}` };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject,
        html,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      return { success: false, error: data.message || `Resend API error (${res.status})` };
    }

    return { success: true, id: data.id };
  } catch (err) {
    console.error("Resend dispatch error:", err);
    return { success: false, error: err instanceof Error ? err.message : "Network error" };
  }
}

export async function sendOrderConfirmationEmail(params: {
  to: string;
  customerName: string;
  orderId: string;
  title: string;
  size: string;
  totalPrice: number;
  advanceAmount: number;
  trackingUrl: string;
}): Promise<EmailSendResult> {
  const priceLine =
    params.totalPrice > 0
      ? `Total: <strong>₹${params.totalPrice.toLocaleString("en-IN")}</strong> (75% advance: ₹${params.advanceAmount.toLocaleString("en-IN")}, 25% balance after video approval)`
      : `Pricing will be confirmed directly with you on WhatsApp (+91 98780 70123).`;

  const html = baseEmailShell({
    pretitle: `Order #${params.orderId}`,
    heading: "Your reference photos are with our sculptors",
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>We have received your custom DIKOR request for <strong>${escapeHtml(params.title)}</strong> (${escapeHtml(params.size)}).</p>
      <div style="margin:20px 0;padding:16px;background:#FAF5EC;border:1px solid #E5D7C3;">
        <p style="margin:0 0 6px 0;"><strong>Order ID:</strong> #${escapeHtml(params.orderId)}</p>
        <p style="margin:0 0 6px 0;"><strong>Expected turnaround:</strong> 9–12 days (7 days crafting &amp; dispatch + courier transit)</p>
        <p style="margin:0;">${priceLine}</p>
      </div>
      <p>
        <a href="${escapeHtml(params.trackingUrl)}" style="display:inline-block;padding:12px 24px;background:#1C1917;color:#FAF5EC;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Track Order Progress</a>
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Order #${params.orderId} received — DIKOR`,
    html,
  });
}

export async function sendPaymentReceiptEmail(params: {
  to: string;
  customerName: string;
  orderId: string;
  title: string;
  paymentType: "advance" | "balance" | "full";
  amount: number;
  transactionId: string;
  trackingUrl: string;
}): Promise<EmailSendResult> {
  const stageLabel =
    params.paymentType === "advance"
      ? "75% Advance Reservation"
      : params.paymentType === "balance"
        ? "25% Final Balance"
        : "Full Order Payment";

  const nextStep =
    params.paymentType === "advance"
      ? "Your production slot is reserved. Our artists begin sculpting and painting now and will share a 360-degree video proof in ~7 days."
      : "Your keepsake is cleared for dispatch in a velvet-lined wooden box. You will receive your tracking details shortly.";

  const html = baseEmailShell({
    pretitle: `Payment Verified · #${params.orderId}`,
    heading: `${stageLabel} received`,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>Your payment of <strong>₹${params.amount.toLocaleString("en-IN")}</strong> for <strong>${escapeHtml(params.title)}</strong> has been verified via Razorpay.</p>
      <div style="margin:20px 0;padding:16px;background:#FAF5EC;border:1px solid #E5D7C3;">
        <p style="margin:0 0 6px 0;"><strong>Stage:</strong> ${escapeHtml(stageLabel)}</p>
        <p style="margin:0 0 6px 0;"><strong>Transaction ID:</strong> ${escapeHtml(params.transactionId)}</p>
        <p style="margin:0;"><strong>Order ID:</strong> #${escapeHtml(params.orderId)}</p>
      </div>
      <p>${nextStep}</p>
      <p>
        <a href="${escapeHtml(params.trackingUrl)}" style="display:inline-block;padding:12px 24px;background:#1C1917;color:#FAF5EC;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">Open Order Dashboard</a>
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Payment receipt (₹${params.amount.toLocaleString("en-IN")}) for Order #${params.orderId} — DIKOR`,
    html,
  });
}

export async function sendStatusUpdateEmail(params: {
  to: string;
  customerName: string;
  orderId: string;
  title: string;
  status: string;
  note?: string;
  courierPartner?: string | null;
  trackingNumber?: string | null;
  trackingUrl: string;
}): Promise<EmailSendResult> {
  const headlineMap: Record<string, { subject: string; heading: string; copy: string }> = {
    approval_shared: {
      subject: `Your 360° craft video is ready — Order #${params.orderId}`,
      heading: "Inspect your finished keepsake on video",
      copy: "Your piece is hand-painted and ready for review. Watch the 360-degree proof in your dashboard and approve it before we pack and ship.",
    },
    shipped: {
      subject: `Dispatched: Order #${params.orderId} is on its way`,
      heading: "Your keepsake has been dispatched",
      copy: "Your sculpture has left our Jalandhar studio in its protective velvet-lined wooden box.",
    },
  };

  const cfg = headlineMap[params.status] || {
    subject: `Order #${params.orderId} update — DIKOR`,
    heading: "Order status updated",
    copy: params.note || "Your order status has moved forward in our studio.",
  };

  const courierHtml =
    params.status === "shipped" && params.trackingNumber
      ? `<p style="margin:0 0 6px 0;"><strong>Courier:</strong> ${escapeHtml(params.courierPartner || "BlueDart Express")} · <strong>AWB:</strong> ${escapeHtml(params.trackingNumber)}</p>`
      : "";

  const html = baseEmailShell({
    pretitle: `Order #${params.orderId}`,
    heading: cfg.heading,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>${cfg.copy}</p>
      ${
        courierHtml || params.note
          ? `<div style="margin:20px 0;padding:16px;background:#FAF5EC;border:1px solid #E5D7C3;">${courierHtml}${params.note ? `<p style="margin:0;">${escapeHtml(params.note)}</p>` : ""}</div>`
          : ""
      }
      <p>
        <a href="${escapeHtml(params.trackingUrl)}" style="display:inline-block;padding:12px 24px;background:#1C1917;color:#FAF5EC;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">View Order &amp; Proof</a>
      </p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: cfg.subject,
    html,
  });
}

export async function sendOtpEmail(params: {
  to: string;
  otp: string;
  purpose?: string;
}): Promise<EmailSendResult> {
  const html = baseEmailShell({
    pretitle: "Verification Code",
    heading: "Your DIKOR verification code",
    bodyHtml: `
      <p style="margin-top:0;">Use this one-time code to ${escapeHtml(params.purpose || "sign in to your DIKOR account")}:</p>
      <p style="margin:20px 0;padding:18px;background:#FAF5EC;border:1px solid #E5D7C3;font-size:28px;font-weight:700;letter-spacing:0.3em;text-align:center;color:#1C1917;">${escapeHtml(params.otp)}</p>
      <p style="font-size:12px;color:#78716C;">This code expires in 10 minutes. Ignore this email if you did not request it.</p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `${params.otp} is your DIKOR verification code`,
    html,
  });
}

export function generateInvoiceEmailHtml(params: {
  customerName: string;
  orderId: string;
  invoiceNumber: string;
  totalPrice: number;
  advancePaid: number;
  balancePaid: number;
  items: Array<{ title: string; size: string; price: number }>;
  invoiceUrl: string;
}): string {
  const { customerName, orderId, invoiceNumber, totalPrice, advancePaid, balancePaid, items, invoiceUrl } = params;

  const rowsHtml = items
    .map(
      (it) => `
      <tr>
        <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;"><strong>${escapeHtml(it.title)}</strong></td>
        <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;">${escapeHtml(it.size)}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;text-align:right;">₹${it.price.toLocaleString("en-IN")}</td>
      </tr>`
    )
    .join("");

  return baseEmailShell({
    pretitle: `Invoice ${invoiceNumber} · Order #${orderId}`,
    heading: "Tax Invoice & Delivery Receipt",
    bodyHtml: `
      <p style="margin-top:0;">Dear <strong>${escapeHtml(customerName)}</strong>,</p>
      <p>Your bespoke DIKOR 3D keepsake has been delivered. Below is your official tax receipt.</p>

      <table style="width:100%;border-collapse:collapse;margin-top:20px;font-size:13px;">
        <thead>
          <tr>
            <th style="text-align:left;padding:10px 8px;border-bottom:2px solid #1C1917;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#57534E;">Item</th>
            <th style="text-align:left;padding:10px 8px;border-bottom:2px solid #1C1917;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#57534E;">Scale</th>
            <th style="text-align:right;padding:10px 8px;border-bottom:2px solid #1C1917;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#57534E;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          <tr>
            <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;">Insured Pan-India Delivery &amp; Wooden Crate</td>
            <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;">Included</td>
            <td style="padding:12px 8px;border-bottom:1px solid #EFE6D8;text-align:right;">FREE</td>
          </tr>
        </tbody>
      </table>

      <div style="margin:20px 0;padding:16px;background:#FAF5EC;border:1px solid #E5D7C3;font-size:13px;">
        <p style="margin:0 0 6px 0;"><strong>Gross Total:</strong> ₹${totalPrice.toLocaleString("en-IN")}</p>
        <p style="margin:0 0 6px 0;"><strong>Advance Paid (75%):</strong> -₹${advancePaid.toLocaleString("en-IN")}</p>
        <p style="margin:0 0 8px 0;"><strong>Balance Cleared (25%):</strong> -₹${balancePaid.toLocaleString("en-IN")}</p>
        <p style="margin:0;padding-top:8px;border-top:1px solid #E5D7C3;font-weight:700;">Balance Due: ₹0.00 (Paid in Full)</p>
      </div>

      <p>
        <a href="${escapeHtml(invoiceUrl)}" style="display:inline-block;padding:12px 24px;background:#1C1917;color:#FAF5EC;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:0.1em;text-transform:uppercase;">View Printable Tax Invoice</a>
      </p>
    `,
  });
}
