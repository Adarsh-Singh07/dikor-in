import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, err } from "@/lib/api-lib";
import { dikorDB, type DBOrder, type DBProduct } from "@/lib/db";
import { estimateDeliveryByPincode, type PincodeEstimate } from "@/lib/pincode";
import { WHATSAPP_LINK, whatsappOrderLink } from "@/lib/catalog";
import { retrieveDikorRagContext, type RagChunk } from "@/lib/chat-rag";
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
  const advPct = o.advancePct || 75;
  const payPart = `${advPct}% Adv: ${o.advancePaid ? "Paid" : "Due"}, Bal: ${o.balancePaid ? "Paid" : "Due"}`;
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
    ["photos_received", "advance_paid", "changes_requested", "approved", "balance_paid"].includes(o.status)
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
  ragContext: string;
}): string {
  const orderLines =
    params.orders.length > 0
      ? params.orders.slice(0, 8).map(formatCustomerOrderLine).join("\n")
      : "No linked orders on this session.";

  const focused = params.focusOrderId
    ? params.orders.find((o) => o.id.toLowerCase() === params.focusOrderId?.toLowerCase())
    : null;

  return `You are the DIKOR Studio Concierge (DIKOR - A Brand of Qanimo, Jalandhar, Punjab).
Use the RETRIEVED STUDIO KNOWLEDGE below to answer accurately, thoughtfully, and conversationally. Think through the customer's exact question and context from prior turns rather than repeating generic boilerplate.
Rules:
1. NEVER use em dashes; use commas, colons, or hyphens instead.
2. Answer directly based on the retrieved facts, catalog prices, policies, and live order/PIN data. If a detail is custom (e.g. Gifting or Display Base pricing), explain why and offer the WhatsApp link (${WHATSAPP_LINK}).
3. Never invent prices, fake order statuses, or unverified claims.
4. Keep responses concise, structured, and helpful. Only link to valid DIKOR routes: [Order Yours](/order), [How to Order](/how-to-order), [Craft Process](/how-it-works), [My Orders](/dashboard), [Profile](/profile), [Return & Refund Policy](/return-refund-policy), [Terms & Conditions](/terms-and-conditions), [Privacy Policy](/privacy-policy), or [WhatsApp Studio](${WHATSAPP_LINK}).

=== RETRIEVED STUDIO KNOWLEDGE ===
${params.ragContext}

=== SESSION CONTEXT ===
Signed-in Customer: ${params.customerName || "Guest Visitor"}
Linked Orders:
${orderLines}
${focused ? `Focused Order #${focused.id}: status=${focused.status}, notes=${focused.studioNotes || "none"}` : ""}`;
}

function buildAdminSystemPrompt(
  snapshot: ReturnType<typeof buildAdminQueueSnapshot>,
  ragContext: string
): string {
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
Studio Notes: ${snapshot.focusedOrder.studioNotes || "None"}`
    : "";

  return `You are the DIKOR Studio Operations Assistant for Admin (DIKOR - A Brand of Qanimo).
Provide clear, operational summaries, catalog checks, action priorities, and ready-to-send WhatsApp follow-up drafts. NEVER use em dashes.

=== RETRIEVED STUDIO KNOWLEDGE & CATALOG ===
${ragContext}

=== LIVE STUDIO QUEUE ===
- Total Orders: ${snapshot.totalOrders}
- Waiting Sculpt / Advance: ${snapshot.counts.waitingSculpt}
- In Production (Printing & Painting): ${snapshot.counts.inProduction}
- Video Proof Pending Review / Changes Requested: ${snapshot.counts.pendingReview}
- Approved / Ready to Ship: ${snapshot.counts.readyToShip}
- Shipped: ${snapshot.counts.shipped}
- Delivered: ${snapshot.counts.delivered}
- Proof Videos >7 days post-delivery: ${snapshot.counts.expiredProofVideosOver7d}
- Reference Photos >30 days old: ${snapshot.counts.purgeablePhotosOver30d}

Recent Orders:
${summaryLines || "No orders in queue."}
${focusBlock}`;
}

async function callOpenAICompatible(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: IncomingMessage[];
}): Promise<string | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);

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
        temperature: 0.45,
        max_tokens: 650,
        messages: [
          { role: "system", content: params.systemPrompt },
          ...params.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errSnippet = await res.text().catch(() => "");
      console.warn("[dikor/chat] LLM HTTP", res.status, params.model, errSnippet.slice(0, 140));
      return null;
    }

    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;

    const text = data?.choices?.[0]?.message?.content?.trim();
    return text ? sanitizeNoEmDash(text) : null;
  } catch (e) {
    console.warn("[dikor/chat] LLM request error:", e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function buildRagSynthesizedFallback(params: {
  userText: string;
  pincodeEstimate: PincodeEstimate | null;
  orders: DBOrder[];
  products: DBProduct[];
  ragChunks: RagChunk[];
  meName?: string | null;
}): string {
  const q = params.userText.toLowerCase();

  if (params.pincodeEstimate) {
    const e = params.pincodeEstimate;
    return [
      `Delivery estimate for PIN **${e.pincode}** (${e.regionLabel}):`,
      `- Studio crafting & dispatch: ${e.dispatchDays} days from Jalandhar (dispatch around ${e.dispatchDateLabel})`,
      `- Courier transit (${e.courierMode}): ${e.transitMinDays}-${e.transitMaxDays} days`,
      `- Total turnaround: **${e.totalMinDays}-${e.totalMaxDays} days** (expected arrival ${e.deliveryWindowLabel})`,
      ``,
      `Ready to configure your piece? [Order Yours](/order) or [Ask on WhatsApp](${whatsappOrderLink(`Hi DIKOR, checking delivery to PIN ${e.pincode}.`)}).`,
    ].join("\n");
  }

  if (q.includes("order") && (q.includes("my") || q.includes("status") || q.includes("track") || q.includes("where"))) {
    if (params.orders.length > 0) {
      const list = params.orders.slice(0, 4).map(formatCustomerOrderLine).join("\n");
      return `Here are your DIKOR orders${params.meName ? ` for ${params.meName}` : ""}:\n${list}\n\nOpen [My Orders](/dashboard) to watch your 360-degree craft video, clear payments, or download your tax invoice.`;
    }
    return `Sign in with Google or the email used on your order to view live updates in [My Orders](/dashboard), or reach us on [WhatsApp](${whatsappOrderLink("Hi DIKOR, I would like to check my order status.")}).`;
  }

  // Synthesize from the top retrieved RAG chunks so different questions receive distinct, relevant answers
  const top = params.ragChunks.slice(0, 3);
  if (top.length > 0) {
    const bullets = top.map((c) => `- **${c.title}:** ${c.text}`).join("\n");
    return [
      `Here is what applies from DIKOR Studio:`,
      bullets,
      ``,
      `Need help starting? [Order Yours](/order) · [How to Order](/how-to-order) · [WhatsApp Studio](${whatsappOrderLink(`Hi DIKOR, question about: ${params.userText.slice(0, 120)}`)})`,
    ].join("\n");
  }

  const activeTitles = params.products.filter((p) => p.isActive).map((p) => p.title).join(", ");
  return `I can help with DIKOR catalog (${activeTitles}), 4-angle photo requirements, PIN-code arrival estimates, split payments, and your orders. Ask anything specific or [Order Yours](/order).`;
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
      `Use the **Media & Retention** tab in [Studio Panel](/admin?tab=retention) to run cleanup.`,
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
  const userMsgs = messages.filter((m) => m.role === "user");
  const lastUserText = userMsgs[userMsgs.length - 1]?.content || "";
  const recentHistoryText = userMsgs.slice(-3, -1).map((m) => m.content).join(" ");

  const products = await dikorDB.getProducts(false).catch(() => []);

  let systemPrompt = "";
  let fallbackReply = "";
  let ragChunks: RagChunk[] = [];
  const suggestedActions: SuggestedAction[] = [];

  if (effectiveMode === "admin") {
    const [orders, expiredVideos, purgeablePhotos] = await Promise.all([
      dikorDB.getOrders(),
      dikorDB.getOrdersWithExpiredProofVideos(7),
      dikorDB.getOrdersWithPurgeablePhotos(30),
    ]);
    const snapshot = buildAdminQueueSnapshot(orders, expiredVideos, purgeablePhotos, focusOrderId);
    const rag = retrieveDikorRagContext({
      queryText: lastUserText,
      recentHistoryText,
      products,
      orders,
      pincodeEstimate,
      topK: 6,
    });
    ragChunks = rag.chunks;
    systemPrompt = buildAdminSystemPrompt(snapshot, rag.formattedContext);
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
    const rag = retrieveDikorRagContext({
      queryText: lastUserText,
      recentHistoryText,
      products,
      orders: customerOrders,
      pincodeEstimate,
      topK: 6,
    });
    ragChunks = rag.chunks;
    systemPrompt = buildCustomerSystemPrompt({
      customerName: me?.name,
      orders: customerOrders,
      focusOrderId,
      pincodeEstimate,
      ragContext: rag.formattedContext,
    });
    fallbackReply = buildRagSynthesizedFallback({
      userText: lastUserText,
      pincodeEstimate,
      orders: customerOrders,
      products,
      ragChunks,
      meName: me?.name,
    });

    if (pincodeEstimate || lastUserText.toLowerCase().includes("order")) {
      suggestedActions.push({ label: "Order Yours", href: "/order" });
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
  let provider: "agnes" | "seek100m" | "gemini" | "openai" | "rag-offline" = "rag-offline";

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

  if (!reply && isRealApiKey(process.env.GEMINI_API_KEY)) {
    reply = await callOpenAICompatible({
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
      apiKey: process.env.GEMINI_API_KEY!,
      model: process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash",
      systemPrompt,
      messages,
    });
    if (reply) provider = "gemini";
  }

  if (!reply && isRealApiKey(process.env.OPENAI_API_KEY)) {
    reply = await callOpenAICompatible({
      baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      apiKey: process.env.OPENAI_API_KEY!,
      model: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
      systemPrompt,
      messages,
    });
    if (reply) provider = "openai";
  }

  if (!reply && isRealApiKey(process.env.SEEK100M_API_KEY)) {
    reply = await callOpenAICompatible({
      baseUrl: process.env.SEEK100M_BASE_URL || "https://100milionseek.top/v1",
      apiKey: process.env.SEEK100M_API_KEY!,
      model: process.env.SEEK100M_MODEL || "deepseek-chat",
      systemPrompt,
      messages,
    });
    if (reply) provider = "seek100m";
  }

  if (!reply) {
    reply = sanitizeNoEmDash(fallbackReply);
    provider = "rag-offline";
  }

  return NextResponse.json({
    reply,
    mode: effectiveMode,
    provider,
    sources: ragChunks.slice(0, 3).map((c) => c.title),
    pincodeEstimate,
    suggestedActions,
  });
}
