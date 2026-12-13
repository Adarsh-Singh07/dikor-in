export const WHATSAPP_NUMBER = "919878070123";
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_HANDLE = "@dikor_in";
export const BRAND_ATTRIBUTION = "A Brand of Qanimo";

export const ADVANCE_PCT = 75;
export const BALANCE_PCT = 25;

export const DISPATCH_DAYS = 8;
export const DELIVERY_WINDOW_TEXT = "11-17 days";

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
    detail: "Desk & shelf scale in PLA 3D print + hand-painted finish, free personalised name included (* Base sold separately under Gifting)",
  },
  {
    id: "dog-6",
    sizeInches: 6,
    label: "6-inch · Custom Dog Miniature",
    shortLabel: "6-inch",
    category: "Dogs",
    price: 3300,
    detail: "Larger display proportion with deeper fur & facial detail, free personalised name included (* Base sold separately under Gifting)",
  },
  {
    id: "cat-5",
    sizeInches: 5,
    label: "5-inch · Custom Cat Miniature",
    shortLabel: "5-inch",
    category: "Cats",
    price: 2600,
    detail: "Compact feline portrait in PLA 3D print + hand-painted finish, free personalised name included (* Base sold separately under Gifting)",
  },
  {
    id: "cat-6",
    sizeInches: 6,
    label: "6-inch · Custom Cat Miniature",
    shortLabel: "6-inch",
    category: "Cats",
    price: 3300,
    detail: "Larger feline sculpture with finer whisker & coat detailing, free personalised name included (* Base sold separately under Gifting)",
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
    copy: "PLA 3D printed and hand-painted 5-inch (₹2,600) or 6-inch (₹3,300) replicas with free personalised name included (* Base sold separately under Gifting).",
    cta: "Order dog miniature",
  },
  {
    key: "Cats",
    title: "Custom Cat Miniature",
    tagline: "Your cat, captured in detail",
    fromPrice: "₹2,600",
    priceConfirmed: true,
    image: "/images/cat-figurine-card.jpg",
    copy: "Every coat pattern and ear tilt sculpted to scale in 5-inch (₹2,600) or 6-inch (₹3,300) PLA 3D print with hand-painted finish and free personalised name.",
    cta: "Order cat miniature",
  },
  {
    key: "Gifting",
    title: "Custom Gifting & Display Bases",
    tagline: "Made to order for warm homes",
    fromPrice: "Confirmed on WhatsApp",
    priceConfirmed: false,
    image: "/images/decor.webp",
    copy: "Standalone display bases for pet miniatures, personalised 3D name signs, keepsake trays, and sculptural gifts quoted directly on WhatsApp.",
    cta: "Plan a custom gift",
  },
];

/** What is included with every DIKOR order */
export const INCLUDED_ALWAYS = [
  "Free personalised name included with every miniature",
  "360-degree craft proof video before dispatch",
  "Insured pan-India courier delivery (11-17 days)",
  "Insured cushioned protective packaging (display base sold separately under Gifting)",
];

export interface Faq {
  q: string;
  a: string;
}

export const FAQS: Faq[] = [
  {
    q: "How much does a dog or cat miniature cost?",
    a: "Both dogs and cats have two fixed sizes: 5-inch for ₹2,600 and 6-inch for ₹3,300. Every miniature is PLA 3D printed, hand-painted, and includes a free personalised name plus insured pan-India delivery. Display bases are not included and are sold separately under Gifting.",
  },
  {
    q: "Is a display base included with pet miniatures?",
    a: "No. Miniatures are delivered standalone with a free personalised name in insured cushioned protective packaging. Optional display base pedestals are sold separately under Gifting and quoted on WhatsApp.",
  },
  {
    q: "How do studio payments work?",
    a: "Online orders support instant checkout via Razorpay (UPI, cards, netbanking). For custom-sculpted keepsakes where a partial advance option applies at checkout, your studio crafting slot opens upon confirmation and our Terms & Conditions govern balance settlement prior to dispatch.",
  },
  {
    q: "How long does crafting and delivery take?",
    a: "Studio sculpting, PLA 3D printing, and hand-painting take 8 days before dispatch from Jalandhar (144001). Depending on your PIN code, courier transit takes 3-9 days so pan-India delivery completes within 11-17 days total.",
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
  { n: 1, title: "Share 4+ craft angles", copy: "Eye-level front, left side, right side, and tail view showing coat markings and posture." },
  { n: 2, title: "Select product & size", copy: "Pick your dog/cat scale or custom gifting piece and configure your free personalised name." },
  { n: 3, title: "Sculpt, PLA print & paint", copy: "3D sculpted and PLA 3D printed layer by layer, then hand-painted in our Jalandhar studio.", eta: "8 days to dispatch" },
  { n: 4, title: "Approve 360° video", copy: "Inspect every angle on video and request tweaks free of charge until it feels right." },
  { n: 5, title: "Insured courier to your door", copy: "Ships from Jalandhar (144001) in insured cushioned packaging across India.", eta: "11-17 days total" },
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

export function splitFor(total: number, pct = ADVANCE_PCT) {
  const safePct = Math.min(100, Math.max(10, Math.round(Number(pct) || ADVANCE_PCT)));
  const advance = Math.round((total * safePct) / 100);
  return { advance, balance: Math.max(0, total - advance), advancePct: safePct };
}

export function whatsappOrderLink(summary: string) {
  return `${WHATSAPP_LINK}?text=${encodeURIComponent(summary)}`;
}
