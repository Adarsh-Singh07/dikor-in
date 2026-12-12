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

function sanitizeText(value: string): string {
  return String(value || "").replace(/\u2014/g, "-");
}

function safeUrl(url: string | undefined | null): string {
  const raw = String(url || "").trim();
  if (!raw) return "https://dikor.in";
  if (raw.startsWith("https://") || raw.startsWith("http://") || raw.startsWith("/")) {
    return raw;
  }
  return "https://dikor.in";
}

function baseEmailShell(params: {
  heading: string;
  pretitle: string;
  bodyHtml: string;
}): string {
  const heading = sanitizeText(params.heading);
  const pretitle = sanitizeText(params.pretitle);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:24px 16px;background-color:#FAF7F2;color:#1C1917;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E5DEC9;">
    <tr>
      <td style="background-color:#1C1917;padding:28px 32px;border-bottom:2px solid #9E7B34;">
        <p style="margin:0;font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#9E7B34;font-weight:700;">DIKOR · A Brand of Qanimo</p>
        <p style="margin:10px 0 0 0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#D6D3D1;">${escapeHtml(pretitle)}</p>
        <h1 style="margin:8px 0 0 0;font-size:24px;line-height:1.25;font-weight:600;color:#FAF7F2;font-family:Georgia,'Times New Roman',serif;">${escapeHtml(heading)}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:32px;font-size:14px;line-height:1.65;color:#1C1917;background-color:#FFFFFF;">
        ${params.bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:20px 32px;border-top:1px solid #E5DEC9;font-size:12px;line-height:1.6;color:#57534E;background-color:#FAF7F2;">
        <p style="margin:0 0 4px 0;font-weight:600;color:#1C1917;">DIKOR · A Brand of Qanimo</p>
        <p style="margin:0 0 4px 0;">Jalandhar Craft Studio, Punjab · dikor.in</p>
        <p style="margin:0;">WhatsApp Support: +91 98780 70123 · Instagram: @dikor_in</p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function ctaButton(href: string, label: string): string {
  return `<p style="margin:24px 0 8px 0;">
    <a href="${escapeHtml(safeUrl(href))}" style="display:inline-block;padding:13px 26px;background-color:#1C1917;color:#FAF7F2;text-decoration:none;font-weight:600;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;border:1px solid #1C1917;">${escapeHtml(sanitizeText(label))}</a>
  </p>`;
}

export async function sendEmail({ to, subject, html }: EmailPayload): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim() || "";
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || "DIKOR Studio <orders@dikor.in>";

  if (!to || !to.includes("@")) {
    return { success: false, error: "Invalid recipient email address" };
  }

  const cleanSubject = sanitizeText(subject);
  const cleanHtml = sanitizeText(html);

  if (!apiKey || apiKey.startsWith("re_placeholder")) {
    console.log(`[Resend Not Configured - Skipped Live Send] to=${to} subject="${cleanSubject}"`);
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
        subject: cleanSubject,
        html: cleanHtml,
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
      ? `Total: <strong>₹${params.totalPrice.toLocaleString("en-IN")}</strong> (75% advance: ₹${params.advanceAmount.toLocaleString("en-IN")}, 25% balance after 360-degree video approval)`
      : `Pricing will be confirmed directly with you on WhatsApp (+91 98780 70123).`;

  const html = baseEmailShell({
    pretitle: `Order #${params.orderId}`,
    heading: "Your reference photos are with our sculptors",
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>We have received your custom DIKOR request for <strong>${escapeHtml(params.title)}</strong> (${escapeHtml(params.size)}).</p>
      <div style="margin:20px 0;padding:18px;background-color:#FAF7F2;border:1px solid #E5DEC9;">
        <p style="margin:0 0 8px 0;"><strong>Order ID:</strong> #${escapeHtml(params.orderId)}</p>
        <p style="margin:0 0 8px 0;"><strong>Craft &amp; Finish:</strong> PLA 3D printing + hand-painted finish (free personalised name included)</p>
        <p style="margin:0 0 8px 0;"><strong>Packaging &amp; Base:</strong> Insured cushioned packaging (no wooden velvet box; display base sold separately under Gifting)</p>
        <p style="margin:0 0 8px 0;"><strong>Delivery Window:</strong> 11-17 days total (8 days studio crafting + PIN-code transit)</p>
        <p style="margin:0;">${priceLine}</p>
      </div>
      ${ctaButton(params.trackingUrl, "Track Order Progress")}
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Order #${params.orderId} received - DIKOR`,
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
      ? "Your studio slot is reserved. Our artists begin 3D sculpting, PLA printing, and hand-painting now (free personalised name included) and will share your 360-degree craft proof video in around 8 days."
      : "Your keepsake is cleared for dispatch in insured cushioned packaging (no wooden velvet box). Total delivery completes within 11-17 days from order confirmation, and your tracking details will arrive shortly.";

  const html = baseEmailShell({
    pretitle: `Payment Verified · #${params.orderId}`,
    heading: `${stageLabel} received`,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>Your payment of <strong>₹${params.amount.toLocaleString("en-IN")}</strong> for <strong>${escapeHtml(params.title)}</strong> has been verified via Razorpay.</p>
      <div style="margin:20px 0;padding:18px;background-color:#FAF7F2;border:1px solid #E5DEC9;">
        <p style="margin:0 0 8px 0;"><strong>Stage:</strong> ${escapeHtml(stageLabel)}</p>
        <p style="margin:0 0 8px 0;"><strong>Transaction ID:</strong> ${escapeHtml(params.transactionId)}</p>
        <p style="margin:0 0 8px 0;"><strong>Order ID:</strong> #${escapeHtml(params.orderId)}</p>
        <p style="margin:0;"><strong>Material:</strong> PLA 3D print + hand-painted acrylic finish</p>
      </div>
      <p>${nextStep}</p>
      ${ctaButton(params.trackingUrl, "Open Order Dashboard")}
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Payment receipt (₹${params.amount.toLocaleString("en-IN")}) for Order #${params.orderId} - DIKOR`,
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
      subject: `Your 360° craft video is ready - Order #${params.orderId}`,
      heading: "Inspect your finished keepsake on video",
      copy: "Your PLA 3D-printed and hand-painted keepsake (with your free personalised name) is ready for review. Watch the 360-degree proof video in your dashboard and approve it before we pack and ship.",
    },
    shipped: {
      subject: `Dispatched: Order #${params.orderId} is on its way`,
      heading: "Your keepsake has been dispatched",
      copy: "Your sculpture has left our Jalandhar studio in insured cushioned packaging (no wooden velvet box). Pan-India delivery typically completes within 11-17 days total from order confirmation.",
    },
  };

  const cfg = headlineMap[params.status] || {
    subject: `Order #${params.orderId} update - DIKOR`,
    heading: "Order status updated",
    copy: params.note || "Your order status has moved forward in our Jalandhar studio.",
  };

  const courierHtml =
    params.status === "shipped" && params.trackingNumber
      ? `<p style="margin:0 0 8px 0;"><strong>Courier:</strong> ${escapeHtml(params.courierPartner || "BlueDart Express")} · <strong>AWB:</strong> ${escapeHtml(params.trackingNumber)}</p>`
      : "";

  const html = baseEmailShell({
    pretitle: `Order #${params.orderId}`,
    heading: cfg.heading,
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>${escapeHtml(sanitizeText(cfg.copy))}</p>
      ${
        courierHtml || params.note
          ? `<div style="margin:20px 0;padding:18px;background-color:#FAF7F2;border:1px solid #E5DEC9;">${courierHtml}${params.note ? `<p style="margin:0;">${escapeHtml(sanitizeText(params.note))}</p>` : ""}</div>`
          : ""
      }
      ${ctaButton(params.trackingUrl, "View Order & Proof")}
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
  const purpose = sanitizeText(params.purpose || "sign in to your DIKOR account");
  const html = baseEmailShell({
    pretitle: "One-Time Verification Code",
    heading: "Your DIKOR sign-in code",
    bodyHtml: `
      <p style="margin-top:0;">Enter this 6-digit verification code to ${escapeHtml(purpose)}:</p>
      <div style="margin:24px 0;padding:20px;background-color:#FAF7F2;border:1px solid #9E7B34;text-align:center;">
        <span style="font-size:30px;font-weight:700;letter-spacing:0.32em;color:#1C1917;font-family:monospace;">${escapeHtml(params.otp)}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#57534E;">This code expires in 10 minutes and works once. If you did not request it, you can safely ignore this email.</p>
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `${params.otp} is your DIKOR verification code`,
    html,
  });
}

export async function sendPhotoPurgeNoticeEmail(params: {
  to: string;
  customerName: string;
  orderId: string;
  title: string;
  retainedImageUrl?: string | null;
  trackingUrl?: string;
}): Promise<EmailSendResult> {
  const orderLink = params.trackingUrl || `https://dikor.in/dashboard/orders/${params.orderId}`;
  const retainedPreview = params.retainedImageUrl
    ? `<div style="margin:20px 0;padding:16px;background-color:#FAF7F2;border:1px solid #E5DEC9;">
        <p style="margin:0 0 10px 0;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.12em;color:#9E7B34;">Retained Main Recognition Photo</p>
        <img src="${escapeHtml(safeUrl(params.retainedImageUrl))}" alt="Retained main reference photo for ${escapeHtml(params.title)}" style="display:block;max-width:220px;width:100%;height:auto;border:1px solid #E5DEC9;" />
      </div>`
    : "";

  const html = baseEmailShell({
    pretitle: `Privacy & Media Retention · #${params.orderId}`,
    heading: "30-day reference photo cleanup completed",
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <p>As part of DIKOR's 30-day privacy retention policy, extra reference angles uploaded for <strong>${escapeHtml(params.title)}</strong> (Order #${escapeHtml(params.orderId)}) have been removed from storage.</p>
      <p>We have retained your <strong>1 main front recognition photo</strong> and your official tax invoice on your order record for future reference.</p>
      ${retainedPreview}
      ${ctaButton(orderLink, "View Order & Tax Invoice")}
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `Reference photo retention update for Order #${params.orderId} - DIKOR`,
    html,
  });
}

export async function sendCustomCustomerEmail(params: {
  to: string;
  customerName: string;
  orderId?: string | null;
  subject: string;
  messageBody: string;
  actionUrl?: string | null;
  actionLabel?: string | null;
}): Promise<EmailSendResult> {
  const formattedMessage = escapeHtml(sanitizeText(params.messageBody)).replace(/\r?\n/g, "<br />");
  const pretitle = params.orderId ? `Studio Update · Order #${params.orderId}` : "DIKOR Studio Update";
  const actionHtml = params.actionUrl
    ? ctaButton(params.actionUrl, params.actionLabel || "Open Order Dashboard")
    : "";

  const html = baseEmailShell({
    pretitle,
    heading: sanitizeText(params.subject),
    bodyHtml: `
      <p style="margin-top:0;">Hi ${escapeHtml(params.customerName)},</p>
      <div style="margin:16px 0;padding:18px;background-color:#FAF7F2;border:1px solid #E5DEC9;">
        <p style="margin:0;">${formattedMessage}</p>
      </div>
      ${actionHtml}
    `,
  });

  return sendEmail({
    to: params.to,
    subject: `${sanitizeText(params.subject)} - DIKOR`,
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
        <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;">
          <strong>${escapeHtml(it.title)}</strong>
          <div style="font-size:12px;color:#57534E;margin-top:2px;">PLA 3D Print + Hand-Painted Finish · Free Personalised Name Included</div>
        </td>
        <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;">${escapeHtml(it.size)}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;text-align:right;">₹${it.price.toLocaleString("en-IN")}</td>
      </tr>`
    )
    .join("");

  return baseEmailShell({
    pretitle: `Invoice ${invoiceNumber} · Order #${orderId}`,
    heading: "Tax Invoice & Delivery Receipt",
    bodyHtml: `
      <p style="margin-top:0;">Dear <strong>${escapeHtml(customerName)}</strong>,</p>
      <p>Your bespoke DIKOR keepsake has been delivered. Below is your official receipt.</p>

      <table role="presentation" style="width:100%;border-collapse:collapse;margin-top:20px;font-size:13px;">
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
            <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;">Insured Pan-India Delivery &amp; Cushioned Packaging (11-17 days · No wooden box)</td>
            <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;">Included</td>
            <td style="padding:12px 8px;border-bottom:1px solid #E5DEC9;text-align:right;">FREE</td>
          </tr>
        </tbody>
      </table>

      <div style="margin:20px 0;padding:18px;background-color:#FAF7F2;border:1px solid #E5DEC9;font-size:13px;">
        <p style="margin:0 0 6px 0;"><strong>Gross Total:</strong> ₹${totalPrice.toLocaleString("en-IN")}</p>
        <p style="margin:0 0 6px 0;"><strong>Advance Paid (75%):</strong> -₹${advancePaid.toLocaleString("en-IN")}</p>
        <p style="margin:0 0 8px 0;"><strong>Balance Cleared (25%):</strong> -₹${balancePaid.toLocaleString("en-IN")}</p>
        <p style="margin:0;padding-top:8px;border-top:1px solid #E5DEC9;font-weight:700;">Balance Due: ₹0.00 (Paid in Full)</p>
      </div>

      ${ctaButton(invoiceUrl, "View Printable Tax Invoice")}
    `,
  });
}
