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
  ["base", "plinth", "pedestal", "stand", "addon", "separate", "separately", "included"],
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

    const adv = p.advancePct || 75;
    chunks.push({
      id: `prod_${p.id}`,
      title: `Catalog: ${p.title}`,
      category: "catalog",
      text: `${p.title} (Category: ${p.category}). Tagline: ${p.tagline || "Custom studio piece"}. Details: ${p.description || "Handcrafted in Jalandhar PLA studio"}. Options & pricing: ${sizeLines}. Minimum upfront checkout advance: ${adv}%.`,
      keywords: [p.category.toLowerCase(), p.title.toLowerCase(), "price", "size", "advance"],
    });
  }

  chunks.push({
    id: "inclusions_craft",
    title: "Material, Inclusions & Base Policy",
    category: "process",
    text: `Every pet miniature is PLA 3D printed and hand-painted in layered acrylic in Jalandhar (${BRAND_ATTRIBUTION}). ${INCLUDED_ALWAYS.join(". ")}. Display bases / plinths are NOT included with Dogs or Cats; Display Base pedestals are sold separately under Gifting.`,
    keywords: ["pla", "material", "paint", "base", "plinth", "pedestal", "included", "packaging", "free", "name"],
  });

  chunks.push({
    id: "craft_workflow",
    title: "Craft Workflow & 4 Photo Angles",
    category: "process",
    text: `${FLOW_STEPS.map((s) => `Step ${s.n} (${s.title}): ${s.copy}${s.eta ? ` [${s.eta}]` : ""}`).join(" ")} Required 4 pet angles: (1) Main Eye-Level Front, (2) Left Side Profile, (3) Right Side Profile, (4) Tail View, plus up to 4 optional extras (75 MB max each). Signed-in users can also choose "Skip photos for now" and upload inside their order page after payment, or order via WhatsApp Guest without logging in.`,
    keywords: ["photo", "angle", "front", "side", "tail", "upload", "skip", "whatsapp", "guest", "flow", "steps", "how"],
  });

  chunks.push({
    id: "payments_cart",
    title: "Cart, Razorpay Split Payment & COD",
    category: "policy",
    text: `Customers can bundle multiple dogs, cats, display bases, or custom gifting items together in the Order Cart and pay online via Razorpay (UPI, cards, credit/debit, netbanking). For custom keepsakes where partial advance applies, customers can select between the product's minimum advance (typically 75%, or 70-100%) and 100% upfront at checkout, paying any remainder only after approving the 360-degree craft proof video. Cash on Delivery (COD) is NOT available because every piece is sculpted individually.`,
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
    text: `Unlimited paint & finish tweaks are included free on your 360-degree craft proof video BEFORE dispatch. Because every sculpture is custom made from your pet photos, non-defective returns or post-sculpting cancellations are not eligible after crafting begins. If a parcel arrives damaged in courier transit (unboxing video within 48 hours of delivery), DIKOR repairs or replaces the piece at zero cost.`,
    keywords: ["return", "refund", "cancel", "cancellation", "damage", "broken", "tweak", "revision", "replace", "unboxing"],
  });

  chunks.push({
    id: "privacy_retention",
    title: "Privacy, Login & Media Auto-Deletion Rules",
    category: "policy",
    text: `Sign in securely with Google or 6-digit Email OTP (Studio Admin uses password login). 360-degree approval videos are automatically removed from studio cloud storage 7 days after delivery (downloadable beforehand in your order dashboard). Extra reference pet photos are cleaned up after 30 days while retaining 1 main front recognition photo and your tax invoice.`,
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
    text: `Brand: DIKOR (${BRAND_ATTRIBUTION}). Location: Jalandhar, Punjab (144001). WhatsApp Studio: +91 98780 70123 (${WHATSAPP_LINK}). Order Emails: orders@dikor.in, Support: dikorgifts@gmail.com. Instagram: @dikor_in.`,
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
          `#${o.id} (${o.title}, ${o.size}): status=${STATUS_LABELS[o.status] || o.status}, total=₹${o.totalPrice}, advPaid=${o.advancePaid}, balPaid=${o.balancePaid}${o.trackingNumber ? `, AWB=${o.trackingNumber}` : ""}`
      )
      .join(" | ");
    lines.unshift(`[USER LIVE ORDERS] ${ordSummary}`);
  }

  return {
    chunks: selected,
    formattedContext: lines.join("\n"),
  };
}
