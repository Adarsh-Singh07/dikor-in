import type { DBOrder, DBProduct } from "@/lib/db";
import {
  AGGREGATE,
  REVIEWS,
} from "@/lib/reviews";
import {
  BRAND_ATTRIBUTION,
  DELIVERY_WINDOW_TEXT,
  DISPATCH_DAYS,
  FAQS,
  FLOW_STEPS,
  INCLUDED_ALWAYS,
  WHATSAPP_LINK,
} from "@/lib/catalog";
import type { PincodeEstimate } from "@/lib/pincode";
import { STATUS_LABELS } from "@/lib/types";

export interface RagChunk {
  id: string;
  title: string;
  category: "catalog" | "process" | "policy" | "logistics" | "reviews" | "account";
  text: string;
  keywords: string[];
}

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "do", "does", "for",
  "from", "get", "have", "how", "i", "if", "in", "is", "it", "me", "my", "no", "of",
  "on", "or", "please", "tell", "the", "this", "to", "what", "when", "where", "which",
  "who", "will", "with", "you", "your",
]);

const SYNONYM_GROUPS: string[][] = [
  ["price", "cost", "rate", "rupees", "inr", "charge", "fee", "much", "expensive", "budget"],
  ["advance", "deposit", "split", "partial", "upfront", "balance", "payment", "pay", "razorpay", "upi", "cod", "cash"],
  ["deliver", "delivery", "shipping", "dispatch", "courier", "arrive", "arrival", "time", "days", "long", "when", "pincode", "pin"],
  ["photo", "photos", "picture", "pictures", "image", "images", "angle", "angles", "front", "side", "tail", "upload", "skip"],
  ["gift", "gifting", "decor", "custom", "nameplate", "keychain", "couple", "memorial"],
  ["size", "sizes", "inch", "inches", "5", "6", "cm", "big", "tall", "small", "compare"],
  ["material", "pla", "3d", "print", "printed", "paint", "painted", "acrylic", "finish", "durable", "box", "packaging"],
  ["video", "360", "proof", "approve", "approval", "tweak", "tweaks", "change", "revision", "edit", "preview"],
  ["return", "refund", "cancel", "cancellation", "damaged", "broken", "policy", "warranty", "guarantee"],
  ["privacy", "delete", "retention", "storage", "days", "auto", "keep", "security", "data"],
  ["order", "orders", "track", "tracking", "status", "cart", "multiple", "bundle"],
  ["review", "reviews", "testimonial", "testimonials", "rating", "feedback", "city", "cities", "real"],
  ["login", "signin", "sign", "google", "otp", "email", "account", "guest", "whatsapp"],
];

function tokenize(text: string): string[] {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const expanded = new Set(base);
  for (const token of base) {
    for (const group of SYNONYM_GROUPS) {
      if (group.includes(token)) {
        for (const syn of group) expanded.add(syn);
      }
    }
  }
  return Array.from(expanded);
}

function buildStaticAndCatalogChunks(products: DBProduct[]): RagChunk[] {
  const chunks: RagChunk[] = [];

  for (const p of products) {
    if (!p.isActive) continue;
    const sizeLines =
      Array.isArray(p.sizes) && p.sizes.length > 0
        ? p.sizes
            .map((s) => `${s.label}: ${s.price && s.price > 0 ? `₹${Math.round(s.price).toLocaleString("en-IN")}` : "Quoted on WhatsApp"}`)
            .join("; ")
        : p.basePrice > 0
          ? `Fixed ₹${Math.round(p.basePrice).toLocaleString("en-IN")}`
          : "Quoted on WhatsApp";

    chunks.push({
      id: `prod_${p.id}`,
      title: `Catalog: ${p.title}`,
      category: "catalog",
      text: `${p.title} (Category: ${p.category}). Tagline: ${p.tagline || "Custom studio piece"}. Details: ${p.description || "Handcrafted in Jalandhar PLA studio"}. Options & pricing: ${sizeLines}. Full payment upfront.`,
      keywords: [p.category.toLowerCase(), p.title.toLowerCase(), "price", "size", "advance"],
    });
  }

  chunks.push({
    id: "inclusions_craft",
    title: "Materials and packaging",
    category: "process",
    text: `Every pet miniature is PLA 3D printed and hand-painted in Jalandhar (${BRAND_ATTRIBUTION}). ${INCLUDED_ALWAYS.join(". ")}.`,
    keywords: ["pla", "material", "paint", "included", "packaging", "free", "name"],
  });

  chunks.push({
    id: "craft_workflow",
    title: "Craft Workflow & 4 Photo Angles",
    category: "process",
    text: `${FLOW_STEPS.map(s=>s.copy).join(" ")} Choose several photos at once. Front, left, right and back views are ideal. Add photos later in My Orders or share them on WhatsApp as a guest.`,
    keywords: ["photo", "angle", "front", "side", "tail", "upload", "skip", "whatsapp", "guest", "flow", "steps", "how"],
  });

  chunks.push({
    id: "payments_cart",
    title: "Cart and payment",
    category: "policy",
    text: "Pay in full before production. Razorpay accepts UPI, cards and netbanking. No cash on delivery. For custom gifts, confirm the quote on WhatsApp first.",
    keywords: ["payment", "razorpay", "upi", "card", "advance", "split", "balance", "cod", "cash", "cart", "multiple"],
  });

  chunks.push({
    id: "delivery_logistics",
    title: "Crafting Dispatch & Pan-India Delivery Timeline",
    category: "logistics",
    text: `Dispatch origin: Jalandhar, Punjab (PIN 144001). Studio sculpting, PLA printing, painting & approval take ${DISPATCH_DAYS} days before dispatch. Insured courier transit adds 3-9 days depending on destination PIN code, giving ${DELIVERY_WINDOW_TEXT} total pan-India delivery. Share any 6-digit Indian PIN code for a specific date estimate.`,
    keywords: ["delivery", "deliver", "shipping", "dispatch", "jalandhar", "144001", "days", "pincode", "pin", "transit", "courier"],
  });

  chunks.push({
    id: "returns_cancellations",
    title: "Return, Refund, Revisions & Cancellation Policy",
    category: "policy",
    text: "Approve or request free tweaks on WhatsApp before dispatch. Contact us on WhatsApp within 24 hours of placing your order to request cancellation. The studio may approve a request only if work has not started. Once we begin making your miniature, we can’t cancel the order. Finished approved pieces are non-returnable. For transit damage, send your order ID and a continuous unedited unboxing video showing the shipping label and damage within 48 hours of delivery for repair or replacement.",
    keywords: ["return", "refund", "cancel", "cancellation", "damage", "broken", "tweak", "revision", "replace", "unboxing"],
  });

  chunks.push({
    id: "privacy_retention",
    title: "Privacy, Login & Media Auto-Deletion Rules",
    category: "policy",
    text: "Sign in with Google or email OTP. Track orders and add photos in My Orders. Updates and approval videos arrive on WhatsApp. Reply there to approve or request changes.",
    keywords: ["privacy", "login", "google", "otp", "video", "delete", "retention", "7", "30", "storage", "download"],
  });

  for (let i = 0; i < FAQS.length; i++) {
    chunks.push({
      id: `faq_${i}`,
      title: `FAQ: ${FAQS[i].q}`,
      category: "policy",
      text: `Q: ${FAQS[i].q} A: ${FAQS[i].a}`,
      keywords: tokenize(FAQS[i].q),
    });
  }

  const sampleQuotes = REVIEWS.slice(0, 5)
    .map((r) => `"${r.quote}" (@${r.handle || "verified"}, ${r.context}, ${r.date})`)
    .join(" | ");
  chunks.push({
    id: "reviews_summary",
    title: "Verified Customer Reviews & Delivered Cities",
    category: "reviews",
    text: `${REVIEWS.length} real customer stories (${AGGREGATE.reviewNote}), delivered to cities including ${AGGREGATE.deliveredCities.join(", ")}. Examples: ${sampleQuotes}`,
    keywords: ["review", "reviews", "testimonial", "testimonials", "city", "cities", "quality", "trust"],
  });

  chunks.push({
    id: "contact_support",
    title: "Studio Contact & Support Channels",
    category: "logistics",
    text: `Brand: DIKOR (${BRAND_ATTRIBUTION}). Location: Jalandhar, Punjab (144001). WhatsApp Studio: +91 98780 70123 (${WHATSAPP_LINK}). Order Emails: orders@dikor.in. Instagram: @dikor_in.`,
    keywords: ["contact", "whatsapp", "phone", "email", "instagram", "address", "location", "support"],
  });

  return chunks;
}

export function retrieveDikorRagContext(params: {
  queryText: string;
  recentHistoryText?: string;
  products: DBProduct[];
  orders?: DBOrder[];
  pincodeEstimate?: PincodeEstimate | null;
  topK?: number;
}): {
  chunks: RagChunk[];
  formattedContext: string;
} {
  const chunks = buildStaticAndCatalogChunks(params.products);
  const queryTokens = tokenize(`${params.queryText} ${params.recentHistoryText || ""}`);

  const scored = chunks.map((chunk) => {
    const haystack = `${chunk.title} ${chunk.text} ${chunk.keywords.join(" ")}`.toLowerCase();
    let score = 0;
    for (const tok of queryTokens) {
      if (chunk.keywords.includes(tok)) score += 3;
      if (chunk.title.toLowerCase().includes(tok)) score += 2.5;
      if (haystack.includes(tok)) score += 1.2;
    }
    if (params.pincodeEstimate && chunk.id === "delivery_logistics") {
      score += 6;
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const limit = params.topK ?? 6;
  const top = scored.filter((s) => s.score > 0).slice(0, limit).map((s) => s.chunk);
  const selected = top.length > 0 ? top : chunks.slice(0, 4);

  const lines = selected.map((c, idx) => `[${idx + 1}] (${c.title}): ${c.text}`);

  if (params.pincodeEstimate) {
    const e = params.pincodeEstimate;
    lines.unshift(
      `[LIVE PIN ESTIMATE] PIN ${e.pincode} (${e.regionLabel}, ${e.courierMode}): Studio craft & dispatch = ${e.dispatchDays} days (by ${e.dispatchDateLabel}); Courier transit = ${e.transitMinDays}-${e.transitMaxDays} days; Total arrival = ${e.totalMinDays}-${e.totalMaxDays} days (${e.deliveryWindowLabel}).`
    );
  }

  if (params.orders && params.orders.length > 0) {
    const ordSummary = params.orders
      .slice(0, 5)
      .map(
        (o) =>
          `#${o.id} (${o.title}, ${o.size}): ${STATUS_LABELS[o.status]}, total=₹${o.totalPrice}, payment received=${o.advancePaid}`
      )
      .join(" | ");
    lines.unshift(`[USER LIVE ORDERS] ${ordSummary}`);
  }

  return {
    chunks: selected,
    formattedContext: lines.join("\n"),
  };
}
