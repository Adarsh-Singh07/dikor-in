import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, err } from "@/lib/api-lib";
import { dikorDB, type DBOrder } from "@/lib/db";
import { estimateDeliveryByPincode, type PincodeEstimate } from "@/lib/pincode";
import { WHATSAPP_LINK, whatsappOrderLink } from "@/lib/catalog";
import { STATUS_LABELS } from "@/lib/types";

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface SuggestedAction {
  label: string;
  href: string;
  external?: boolean;
}

function sanitizeNoEmDash(text: string): string {
  return String(text || "").replace(/\u2014/g, "-");
}

function isRealApiKey(key?: string | null): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length > 8 && !trimmed.startsWith("your_") && !trimmed.includes("placeholder");
}

function extractIndianPincode(messages: IncomingMessage[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role !== "user") continue;
    const match = messages[i].content.match(/\b([1-9][0-9]{5})\b/);
    if (match) return match[1];
  }
  return null;
}

function formatCustomerOrderLine(o: DBOrder): string {
  const label = STATUS_LABELS[o.status] || o.status;
  const pricePart = o.totalPrice > 0 ? `₹${o.totalPrice.toLocaleString("en-IN")}` : "Quoted on WhatsApp";
  const payPart = `Advance: ${o.advancePaid ? "Paid" : "Pending"}, Balance: ${o.balancePaid ? "Paid" : "Pending"}`;
  const trackPart = o.trackingNumber ? `, Courier: ${o.courierPartner || "BlueDart"} AWB ${o.trackingNumber}` : "";
  return `- #${o.id} (${o.title}, ${o.size}): ${label} | ${pricePart} | ${payPart}${trackPart}`;
}

function buildAdminQueueSnapshot(
  orders: DBOrder[],
  expiredVideos: DBOrder[],
  purgeablePhotos: DBOrder[],
  focusOrderId?: string
) {
  const waitingSculpt = orders.filter((o) =>
    ["photos_received", "advance_pending", "advance_paid"].includes(o.status)
  );
  const inProduction = orders.filter((o) => o.status === "in_production");
  const pendingReview = orders.filter((o) =>
    ["approval_shared", "changes_requested"].includes(o.status)
  );
  const readyToShip = orders.filter((o) =>
    ["approved", "balance_pending", "balance_paid"].includes(o.status)
  );
  const shipped = orders.filter((o) => o.status === "shipped");
  const delivered = orders.filter((o) => o.status === "delivered");

  const actionNeeded = orders.filter((o) =>
    [
      "photos_received",
      "advance_paid",
      "changes_requested",
      "approved",
      "balance_paid",
    ].includes(o.status)
  );

  const focusedOrder = focusOrderId
    ? orders.find((o) => o.id.toLowerCase() === focusOrderId.toLowerCase()) || null
    : null;

  return {
    totalOrders: orders.length,
    counts: {
      waitingSculpt: waitingSculpt.length,
      inProduction: inProduction.length,
      pendingReview: pendingReview.length,
      readyToShip: readyToShip.length,
      shipped: shipped.length,
      delivered: delivered.length,
      expiredProofVideosOver7d: expiredVideos.length,
      purgeablePhotosOver30d: purgeablePhotos.length,
    },
    actionNeeded,
    expiredVideos,
    purgeablePhotos,
    recentOrders: orders.slice(0, 20),
    focusedOrder,
  };
}

function buildCustomerSystemPrompt(params: {
  customerName?: string | null;
  orders: DBOrder[];
  focusOrderId?: string;
  pincodeEstimate: PincodeEstimate | null;
}): string {
  const orderLines =
    params.orders.length > 0
      ? params.orders.slice(0, 8).map(formatCustomerOrderLine).join("\n")
      : "No linked orders on this session.";

  const focused = params.focusOrderId
    ? params.orders.find((o) => o.id.toLowerCase() === params.focusOrderId?.toLowerCase())
    : null;

  const pinBlock = params.pincodeEstimate
    ? `Live PIN Estimate for ${params.pincodeEstimate.pincode}:
- Region: ${params.pincodeEstimate.regionLabel}
- Courier: ${params.pincodeEstimate.courierMode}
- Crafting & Dispatch: ${params.pincodeEstimate.dispatchDays} days (by ${params.pincodeEstimate.dispatchDateLabel})
- Transit: ${params.pincodeEstimate.transitMinDays}-${params.pincodeEstimate.transitMaxDays} days
- Total Turnaround: ${params.pincodeEstimate.totalMinDays}-${params.pincodeEstimate.totalMaxDays} days (Estimated arrival: ${params.pincodeEstimate.deliveryWindowLabel})`
    : "No 6-digit PIN code detected yet.";

  return `You are the DIKOR Studio Assistant (DIKOR - A Brand of Qanimo, Jalandhar, Punjab).
Be concise, warm, accurate, and practical. NEVER use em dashes; use commas, colons, or hyphens instead.

Verified DIKOR Studio Facts:
- Categories & Pricing:
  - Dogs & Cats custom miniatures: 5-inch is ₹2,600 (75% advance ₹1,950 + 25% balance ₹650), 6-inch is ₹3,300 (75% advance ₹2,475 + 25% balance ₹825).
  - Gifting (custom 3D gifts & standalone Display Base pedestals): quoted directly on WhatsApp (${WHATSAPP_LINK}).
- Craft & Inclusions:
  - Printed in PLA and hand-painted in acrylic.
  - Free personalised name included.
  - NO wooden velvet box (ships in insured cushioned packaging).
  - NO plinth/display base included with pet miniatures (Display Base is sold separately under Gifting).
- 4 Required Photos for Dogs & Cats:
  1. Main Photo: Front eye-level
  2. Left side profile
  3. Right side profile
  4. Tail view
  (Optional additional angles can also be uploaded up to 75 MB.)
- Payment & Delivery:
  - Split payment via Razorpay (UPI, cards, netbanking): 75% advance to start, 25% balance only after you approve your 360-degree craft proof video. Cash on Delivery is not available for custom sculptures.
  - Total delivery turnaround: 11-17 days across India (8 days studio crafting in Jalandhar 144001 + 3-9 days PIN-code transit).
- Retention Policy:
  - 360-degree proof video is auto-removed 7 days after delivery (downloadable in dashboard beforehand).
  - Extra reference photos are cleaned up after 30 days while keeping 1 main front recognition photo and tax invoice.
- WhatsApp Support: +91 98780 70123 (${WHATSAPP_LINK}).

${pinBlock}

Signed-in Customer: ${params.customerName || "Guest Visitor"}
Customer Orders:
${orderLines}
${focused ? `\nFocused Order #${focused.id}: status=${focused.status}, notes=${focused.studioNotes || "none"}` : ""}

When helpful, include a clear Markdown link to [Start an Order](/order), [My Orders](/dashboard), or [WhatsApp Studio](${WHATSAPP_LINK}). Do not invent order details or unverified claims.`;
}

function buildAdminSystemPrompt(snapshot: ReturnType<typeof buildAdminQueueSnapshot>): string {
  const summaryLines = snapshot.recentOrders
    .map((o) => {
      const label = STATUS_LABELS[o.status] || o.status;
      return `- #${o.id} | ${o.customerName} (${o.city}) | ${o.title} (${o.size}) | ${label} | ₹${o.totalPrice} | Adv:${o.advancePaid ? "Y" : "N"} Bal:${o.balancePaid ? "Y" : "N"}${o.trackingNumber ? ` | AWB:${o.trackingNumber}` : ""}`;
    })
    .join("\n");

  const focusBlock = snapshot.focusedOrder
    ? `\nFocused Order #${snapshot.focusedOrder.id}:
Customer: ${snapshot.focusedOrder.customerName} (${snapshot.focusedOrder.city})
Title: ${snapshot.focusedOrder.title} (${snapshot.focusedOrder.size})
Status: ${snapshot.focusedOrder.status}
Studio Notes: ${snapshot.focusedOrder.studioNotes || "None"}
Recent Events: ${(snapshot.focusedOrder.events || [])
        .slice(-4)
        .map((e) => `${e.at}: ${e.status} (${e.note || ""})`)
        .join(" | ")}`
    : "";

  return `You are the DIKOR Studio Operations Assistant for Admin (DIKOR - A Brand of Qanimo).
Provide clear, operational summaries, action priorities, and ready-to-send WhatsApp follow-up drafts. NEVER use em dashes.

Live Studio Queue Metrics:
- Total Orders: ${snapshot.totalOrders}
- Waiting Sculpt / Advance: ${snapshot.counts.waitingSculpt}
- In Production (Printing & Painting): ${snapshot.counts.inProduction}
- Video Proof Pending Review / Changes Requested: ${snapshot.counts.pendingReview}
- Approved / Ready to Ship: ${snapshot.counts.readyToShip}
- Shipped: ${snapshot.counts.shipped}
- Delivered: ${snapshot.counts.delivered}
- Proof Videos >7 days post-delivery (cleanup eligible): ${snapshot.counts.expiredProofVideosOver7d} (${snapshot.expiredVideos.map((o) => `#${o.id}`).join(", ") || "none"})
- Reference Photos >30 days old (purge eligible): ${snapshot.counts.purgeablePhotosOver30d} (${snapshot.purgeablePhotos.map((o) => `#${o.id}`).join(", ") || "none"})

Recent / Active Orders (non-sensitive summary):
${summaryLines || "No orders in queue."}
${focusBlock}

Be concise and actionable. When drafting a WhatsApp follow-up for an order, keep it polite, mention 360-degree proof / 11-17 days / PLA finish as relevant, and include no em dashes.`;
}

async function callOpenAICompatible(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: IncomingMessage[];
}): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const endpoint = `${params.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.4,
        max_tokens: 550,
        messages: [
          { role: "system", content: params.systemPrompt },
          ...params.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;

    const text = data?.choices?.[0]?.message?.content?.trim();
    return text ? sanitizeNoEmDash(text) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function buildDeterministicCustomerReply(params: {
  userText: string;
  pincodeEstimate: PincodeEstimate | null;
  orders: DBOrder[];
  meName?: string | null;
}): string {
  const q = params.userText.toLowerCase();

  if (params.pincodeEstimate) {
    const e = params.pincodeEstimate;
    return [
      `Delivery estimate for PIN **${e.pincode}** (${e.regionLabel}):`,
      `- Studio crafting & dispatch: ${e.dispatchDays} days from Jalandhar (dispatch around ${e.dispatchDateLabel})`,
      `- Courier transit (${e.courierMode}): ${e.transitMinDays}-${e.transitMaxDays} days`,
      `- Total turnaround: **${e.totalMinDays}-${e.totalMaxDays} days** (estimated arrival ${e.deliveryWindowLabel})`,
      ``,
      `Every figurine is PLA 3D-printed and hand-painted with a free personalised name, shipped in insured cushioned packaging. [Start your order](/order) or [Ask on WhatsApp](${whatsappOrderLink(`Hi DIKOR, checking delivery to PIN ${e.pincode}.`)}).`,
    ].join("\n");
  }

  if (q.includes("order") && (q.includes("my") || q.includes("status") || q.includes("track") || q.includes("where"))) {
    if (params.orders.length > 0) {
      const list = params.orders.slice(0, 4).map(formatCustomerOrderLine).join("\n");
      return `Here are your recent DIKOR orders${params.meName ? ` for ${params.meName}` : ""}:\n${list}\n\nOpen [My Orders](/dashboard) to watch your 360-degree craft video, clear payments, or download your tax invoice.`;
    }
    return `Sign in with the email used on your order to view live status in [My Orders](/dashboard), or message us on [WhatsApp](${whatsappOrderLink("Hi DIKOR, I would like to check my order status.")}).`;
  }

  if (q.includes("base") || q.includes("plinth") || q.includes("gift") || q.includes("pedestal")) {
    return [
      `**Display Base & Custom Gifting:**`,
      `Pet miniatures do not include a plinth base by default (Display Base pedestals are sold separately under **Gifting**).`,
      `Both custom 3D gifts and standalone Display Bases are quoted directly on WhatsApp based on sizing and engraving.`,
      `[Request a Gifting / Base Quote on WhatsApp](${whatsappOrderLink("Hi DIKOR, I would like a quote for a Display Base / Custom Gifting piece.")})`,
    ].join("\n");
  }

  if (q.includes("photo") || q.includes("angle") || q.includes("picture") || q.includes("image")) {
    return [
      `**4 Required Reference Photos for Dogs & Cats:**`,
      `1. **Main Photo: Eye-Level Front** (clear face, eyes, and markings)`,
      `2. **Left Side Profile** (body stance and coat details)`,
      `3. **Right Side Profile** (coat markings on the opposite side)`,
      `4. **Tail View** (rear markings and tail shape)`,
      ``,
      `You can also add optional extra angles (up to 75 MB). Ready to upload? [Build your keepsake](/order).`,
    ].join("\n");
  }

  if (q.includes("price") || q.includes("cost") || q.includes("how much") || q.includes("5") || q.includes("6") || q.includes("split") || q.includes("cod")) {
    return [
      `**DIKOR Pricing & Split Payment:**`,
      `- **5-inch Dog or Cat Miniature:** ₹2,600 (₹1,950 75% advance + ₹650 25% balance)`,
      `- **6-inch Dog or Cat Miniature:** ₹3,300 (₹2,475 75% advance + ₹825 25% balance)`,
      `- **Included:** PLA 3D print, hand-painted acrylic finish, free personalised name, 360-degree craft proof video before dispatch, and insured cushioned packaging (no wooden box, base sold separately under Gifting).`,
      `- **Payment:** Online via Razorpay (UPI, cards, netbanking). Cash on Delivery is not available because each piece is custom sculpted.`,
    ].join("\n");
  }

  if (q.includes("deliver") || q.includes("days") || q.includes("time") || q.includes("shipping") || q.includes("pin")) {
    return `DIKOR delivers across India in **11-17 days** total (8 days studio crafting and hand-painting in Jalandhar + 3-9 days PIN-code courier transit). Reply with your **6-digit PIN code** and I will calculate your exact arrival window.`;
  }

  return [
    `I can help with DIKOR custom 3D pet miniatures and gifting:`,
    `- **Dogs & Cats:** 5-inch (₹2,600) & 6-inch (₹3,300), PLA 3D print + hand-painted finish, free personalised name included.`,
    `- **Delivery:** 11-17 days across India (share any 6-digit PIN code for a live estimate).`,
    `- **4 Required Photos:** Front eye-level, left side, right side, and tail view.`,
    `- **Gifting & Display Base:** Quoted directly on [WhatsApp](${whatsappOrderLink("Hi DIKOR, I have a question about a custom miniature / gift.")}).`,
  ].join("\n");
}

function buildDeterministicAdminReply(
  userText: string,
  snapshot: ReturnType<typeof buildAdminQueueSnapshot>
): string {
  const q = userText.toLowerCase();
  const orderMatch = userText.match(/#?(DKR-[A-Z0-9-]+)/i);
  const targetOrder = orderMatch
    ? snapshot.recentOrders.find((o) => o.id.toLowerCase() === orderMatch[1].toLowerCase()) ||
      snapshot.actionNeeded.find((o) => o.id.toLowerCase() === orderMatch[1].toLowerCase())
    : snapshot.focusedOrder;

  if ((q.includes("whatsapp") || q.includes("draft") || q.includes("follow")) && targetOrder) {
    const label = STATUS_LABELS[targetOrder.status] || targetOrder.status;
    return [
      `**WhatsApp Follow-up Draft for #${targetOrder.id} (${targetOrder.customerName}):**`,
      `Hi ${targetOrder.customerName}, sharing a quick update from DIKOR Studio on your custom keepsake "${targetOrder.title}" (${targetOrder.size}). Current stage: ${label}. Let us know if you need anything on +91 98780 70123.`,
      ``,
      `[Open Prefilled WhatsApp](${whatsappOrderLink(`Hi ${targetOrder.customerName}, update from DIKOR Studio for Order #${targetOrder.id} (${label}).`)})`,
    ].join("\n");
  }

  if (q.includes("clean") || q.includes("purge") || q.includes("video") || q.includes("photo") || q.includes("retention")) {
    return [
      `**Media Retention Queue:**`,
      `- **Proof videos >7 days post-delivery:** ${snapshot.counts.expiredProofVideosOver7d}${snapshot.expiredVideos.length ? ` (${snapshot.expiredVideos.slice(0, 6).map((o) => `#${o.id}`).join(", ")})` : ""}`,
      `- **Reference photos >30 days old:** ${snapshot.counts.purgeablePhotosOver30d}${snapshot.purgeablePhotos.length ? ` (${snapshot.purgeablePhotos.slice(0, 6).map((o) => `#${o.id}`).join(", ")})` : ""}`,
      `Use the **Media & Retention** tab in [Studio Panel](/admin) to run cleanup.`,
    ].join("\n");
  }

  if (q.includes("action") || q.includes("need") || q.includes("pending")) {
    const lines =
      snapshot.actionNeeded.length > 0
        ? snapshot.actionNeeded
            .slice(0, 8)
            .map((o) => `- **#${o.id}** (${o.customerName}, ${o.size}): ${STATUS_LABELS[o.status] || o.status}`)
            .join("\n")
        : "No orders currently flagged for immediate studio action.";
    return `**Orders Needing Studio Action (${snapshot.actionNeeded.length}):**\n${lines}`;
  }

  return [
    `**Today's DIKOR Studio Queue (${snapshot.totalOrders} total orders):**`,
    `- Waiting sculpt / advance: ${snapshot.counts.waitingSculpt}`,
    `- In production (PLA print & hand-paint): ${snapshot.counts.inProduction}`,
    `- Video proof pending review / tweaks: ${snapshot.counts.pendingReview}`,
    `- Approved / ready to ship: ${snapshot.counts.readyToShip}`,
    `- Shipped: ${snapshot.counts.shipped} | Delivered: ${snapshot.counts.delivered}`,
    `- Cleanup queue: ${snapshot.counts.expiredProofVideosOver7d} expired proof videos (>7d), ${snapshot.counts.purgeablePhotosOver30d} purgeable photo sets (>30d)`,
  ].join("\n");
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];

  const messages: IncomingMessage[] = rawMessages
    .filter(
      (m: unknown): m is { role: string; content: string } =>
        Boolean(m && typeof m === "object" && typeof (m as { content?: unknown }).content === "string")
    )
    .map((m: { role: string; content: string }) => ({
      role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
      content: m.content.trim().slice(0, 2000),
    }))
    .filter((m: IncomingMessage) => m.content.length > 0)
    .slice(-12);

  if (messages.length === 0 || !messages.some((m) => m.role === "user")) {
    return err("Please send a message to start.", 400);
  }

  const me = await getSessionUser(req);
  const isAdmin = me?.role === "admin";
  const requestedMode = body?.mode === "customer" ? "customer" : body?.mode === "admin" ? "admin" : undefined;
  const effectiveMode: "customer" | "admin" = isAdmin && requestedMode !== "customer" ? "admin" : "customer";
  const focusOrderId = typeof body?.orderId === "string" ? body.orderId.trim() : undefined;

  const detectedPin = extractIndianPincode(messages);
  const pincodeEstimate = detectedPin ? estimateDeliveryByPincode(detectedPin) : null;
  const lastUserText = [...messages].reverse().find((m) => m.role === "user")?.content || "";

  let systemPrompt = "";
  let fallbackReply = "";
  const suggestedActions: SuggestedAction[] = [];

  if (effectiveMode === "admin") {
    const [orders, expiredVideos, purgeablePhotos] = await Promise.all([
      dikorDB.getOrders(),
      dikorDB.getOrdersWithExpiredProofVideos(7),
      dikorDB.getOrdersWithPurgeablePhotos(30),
    ]);
    const snapshot = buildAdminQueueSnapshot(orders, expiredVideos, purgeablePhotos, focusOrderId);
    systemPrompt = buildAdminSystemPrompt(snapshot);
    fallbackReply = buildDeterministicAdminReply(lastUserText, snapshot);
    suggestedActions.push(
      { label: "Open Studio Panel", href: "/admin" },
      {
        label: "WhatsApp Studio",
        href: whatsappOrderLink(`Studio query: ${lastUserText.slice(0, 120)}`),
        external: true,
      }
    );
  } else {
    const customerOrders = me ? await dikorDB.getOrdersByUser(me.id, me.email) : [];
    systemPrompt = buildCustomerSystemPrompt({
      customerName: me?.name,
      orders: customerOrders,
      focusOrderId,
      pincodeEstimate,
    });
    fallbackReply = buildDeterministicCustomerReply({
      userText: lastUserText,
      pincodeEstimate,
      orders: customerOrders,
      meName: me?.name,
    });

    if (pincodeEstimate || lastUserText.toLowerCase().includes("order")) {
      suggestedActions.push({ label: "Order Keepsake", href: "/order" });
    }
    if (me) {
      suggestedActions.push({ label: "My Orders", href: "/dashboard" });
    }
    suggestedActions.push({
      label: "WhatsApp Us",
      href: whatsappOrderLink(`Hi DIKOR! ${lastUserText.slice(0, 140)}`),
      external: true,
    });
  }

  let reply: string | null = null;
  let provider: "agnes" | "seek100m" | "offline" = "offline";

  const agnesKey = process.env.AGNES_API_KEY;
  if (isRealApiKey(agnesKey)) {
    reply = await callOpenAICompatible({
      baseUrl: process.env.AGNES_BASE_URL || "https://apihub.agnes-ai.com/v1",
      apiKey: agnesKey,
      model: process.env.AGNES_CHAT_MODEL || "agnes-3.0-flash",
      systemPrompt,
      messages,
    });
    if (reply) provider = "agnes";
  }

  if (!reply) {
    const seekKey = process.env.SEEK100M_API_KEY;
    if (isRealApiKey(seekKey)) {
      reply = await callOpenAICompatible({
        baseUrl: process.env.SEEK100M_BASE_URL || "https://100milionseek.top/v1",
        apiKey: seekKey,
        model: process.env.SEEK100M_MODEL || "deepseek-chat",
        systemPrompt,
        messages,
      });
      if (reply) provider = "seek100m";
    }
  }

  if (!reply) {
    reply = sanitizeNoEmDash(fallbackReply);
    provider = "offline";
  }

  return NextResponse.json({
    reply,
    mode: effectiveMode,
    provider,
    pincodeEstimate,
    suggestedActions,
  });
}
