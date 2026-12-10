export const WHATSAPP_NUMBER = "919878070123";
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_HANDLE = "@dikor_in";

export const ADVANCE_PCT = 75;
export const BALANCE_PCT = 25;

export const DISPATCH_DAYS = 7;
export const DELIVERY_WINDOW_TEXT = "9–12 days";

export interface PetSizeOption {
  id: string;
  sizeInches: 5 | 6;
  label: string;
  shortLabel: string;
  category: "Dogs" | "Cats";
  price: number;
  detail: string;
}

export const PRODUCT_SIZES: PetSizeOption[] = [
  {
    id: "dog-5",
    sizeInches: 5,
    label: "5-inch · Custom Dog Miniature",
    shortLabel: "5-inch",
    category: "Dogs",
    price: 2600,
    detail: "Desk & shelf scale, walnut plinth with engraved name plaque",
  },
  {
    id: "dog-6",
    sizeInches: 6,
    label: "6-inch · Custom Dog Miniature",
    shortLabel: "6-inch",
    category: "Dogs",
    price: 3300,
    detail: "Larger display proportion with deeper fur & facial detail",
  },
  {
    id: "cat-5",
    sizeInches: 5,
    label: "5-inch · Custom Cat Miniature",
    shortLabel: "5-inch",
    category: "Cats",
    price: 2600,
    detail: "Compact feline portrait on walnut plinth with name plaque",
  },
  {
    id: "cat-6",
    sizeInches: 6,
    label: "6-inch · Custom Cat Miniature",
    shortLabel: "6-inch",
    category: "Cats",
    price: 3300,
    detail: "Larger feline sculpture with finer whisker & coat detailing",
  },
];

// Backward-compatible alias for existing imports
export const PET_SIZES = PRODUCT_SIZES;

export interface Category {
  key: "Dogs" | "Cats" | "Gifting";
  title: string;
  tagline: string;
  fromPrice: string;
  priceConfirmed: boolean;
  image: string;
  copy: string;
  cta: string;
}

export const CATEGORIES: Category[] = [
  {
    key: "Dogs",
    title: "Custom Dog Miniature",
    tagline: "Your dog, crafted by hand",
    fromPrice: "₹2,600",
    priceConfirmed: true,
    image: "/images/hero-dog.webp",
    copy: "Hand-painted 5-inch (₹2,600) or 6-inch (₹3,300) replicas built from 4–5 clear photos.",
    cta: "Order dog miniature",
  },
  {
    key: "Cats",
    title: "Custom Cat Miniature",
    tagline: "Your cat, captured in detail",
    fromPrice: "₹2,600",
    priceConfirmed: true,
    image: "/images/cat-figurine-card.jpg",
    copy: "Every coat pattern and ear tilt sculpted to scale in 5-inch (₹2,600) or 6-inch (₹3,300).",
    cta: "Order cat miniature",
  },
  {
    key: "Gifting",
    title: "Custom Gifting",
    tagline: "Made to order for warm homes",
    fromPrice: "Confirmed on WhatsApp",
    priceConfirmed: false,
    image: "/images/decor.webp",
    copy: "Personalised 3D name signs, keepsake trays, and sculptural gifts designed around your note.",
    cta: "Plan a custom gift",
  },
];

/** What is included with every DIKOR order */
export const INCLUDED_ALWAYS = [
  "Laser-engraved brass name plaque",
  "Insured pan-India courier delivery (9–12 days)",
  "360-degree craft proof video before dispatch",
  "Protective velvet-lined wooden keepsake box",
];

export interface Faq {
  q: string;
  a: string;
}

export const FAQS: Faq[] = [
  {
    q: "How much does a dog or cat miniature cost?",
    a: "Both dogs and cats have two fixed sizes: 5-inch for ₹2,600 and 6-inch for ₹3,300. The brass name plaque and pan-India insured delivery are included. Custom Gifting pieces are quoted directly on WhatsApp.",
  },
  {
    q: "How does split payment work?",
    a: "Sign in to pay 75% advance when placing your order to start sculpting and printing. Once you approve the 360-degree video of the finished piece, clear the remaining 25% balance before dispatch.",
  },
  {
    q: "How long does crafting and delivery take?",
    a: "Studio sculpting, resin printing, and hand-painting take 7 days before dispatch from Jalandhar. Depending on your PIN code, pan-India courier delivery completes within 9–12 days total.",
  },
  {
    q: "Will I see the finished figurine before it ships?",
    a: "Yes. We share a 360-degree video proof in your dashboard and only pack and ship it once you approve.",
  },
  {
    q: "Is Cash on Delivery available?",
    a: "No. Every keepsake is sculpted from your photos specifically for you, so orders are confirmed online via Razorpay (UPI, cards, netbanking) with your video approval before shipping.",
  },
];

export interface FlowStep {
  n: number;
  title: string;
  copy: string;
  eta?: string;
}

export const FLOW_STEPS: FlowStep[] = [
  { n: 1, title: "Upload 4–5 photos", copy: "Front eye-level, side profile, and daylight shots showing coat markings." },
  { n: 2, title: "Pick 5\" or 6\" & pay 75%", copy: "Choose fixed 5-inch (₹2,600) or 6-inch (₹3,300) for Dogs & Cats, or confirm Gifting on WhatsApp." },
  { n: 3, title: "Sculpt, print & paint", copy: "3D sculpted layer by layer in fine SLA resin and hand-painted in our Jalandhar studio.", eta: "7 days to dispatch" },
  { n: 4, title: "Approve 360° video", copy: "Inspect every angle on video and request tweaks free of charge until it feels right." },
  { n: 5, title: "Courier to your doorstep", copy: "Clear the 25% balance and track your velvet-crated parcel across India.", eta: "9–12 days total" },
];

export function catalogKeyToStoreCategory(key: string): string {
  switch (key) {
    case "Dogs":
      return "Dogs";
    case "Cats":
      return "Cats";
    case "Gifting":
      return "Gifting";
    default:
      return key;
  }
}

export function priceFor(categoryKey: string, sizeId?: string): number | null {
  if (categoryKey === "Gifting" || categoryKey === "Decor") return null;
  if (sizeId) {
    const opt = PRODUCT_SIZES.find((s) => s.id === sizeId);
    if (opt) return opt.price;
  }
  if (categoryKey === "Dogs" || categoryKey === "Cats" || categoryKey === "Pets") {
    return 2600;
  }
  return null;
}

export const inr = (n: number) => "₹" + (n || 0).toLocaleString("en-IN");

export function splitFor(total: number) {
  const advance = Math.round((total * ADVANCE_PCT) / 100);
  return { advance, balance: total - advance };
}

export function whatsappOrderLink(summary: string) {
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(summary)}`;
}
