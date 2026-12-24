export const WHATSAPP_NUMBER = "919878070123";
export const WHATSAPP_LINK = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_HANDLE = "@dikor_in";
export const BRAND_ATTRIBUTION = "A Brand of Qanimo";

export const ADVANCE_PCT = 100;
export const BALANCE_PCT = 0;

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
    price: 2500,
    detail: "Desk & shelf scale in PLA 3D print + hand-painted finish, free personalised name included",
  },
  {
    id: "dog-6",
    sizeInches: 6,
    label: "6-inch · Custom Dog Miniature",
    shortLabel: "6-inch",
    category: "Dogs",
    price: 3200,
    detail: "Larger display proportion with deeper fur & facial detail, free personalised name included",
  },
  {
    id: "cat-5",
    sizeInches: 5,
    label: "5-inch · Custom Cat Miniature",
    shortLabel: "5-inch",
    category: "Cats",
    price: 2500,
    detail: "Compact feline portrait in PLA 3D print + hand-painted finish, free personalised name included",
  },
  {
    id: "cat-6",
    sizeInches: 6,
    label: "6-inch · Custom Cat Miniature",
    shortLabel: "6-inch",
    category: "Cats",
    price: 3200,
    detail: "Larger feline sculpture with finer whisker & coat detailing, free personalised name included",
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
    fromPrice: "₹2,500",
    priceConfirmed: true,
    image: "/images/hero-dog.webp",
    copy: "Hand-painted from your photos.",
    cta: "Order dog miniature",
  },
  {
    key: "Cats",
    title: "Custom Cat Miniature",
    tagline: "Your cat, captured in detail",
    fromPrice: "₹2,500",
    priceConfirmed: true,
    image: "/images/cat-figurine-card.jpg",
    copy: "Hand-painted from your photos.",
    cta: "Order cat miniature",
  },
  {
    key: "Gifting",
    title: "Custom Gifting",
    tagline: "Made to order for warm homes",
    fromPrice: "Confirmed on WhatsApp",
    priceConfirmed: false,
    image: "/images/decor.webp",
    copy: "personalised 3D name signs, keepsake trays, and sculptural gifts quoted directly on WhatsApp.",
    cta: "Plan a custom gift",
  },
];

/** What is included with every DIKOR order */
export const INCLUDED_ALWAYS = [
  "Your pet’s name included",
  "Video approval on WhatsApp before dispatch",
  "Insured pan-India courier delivery (11-17 days)",
  "Insured cushioned protective packaging",
];

export interface Faq {
  q: string;
  a: string;
}

export function minimumPrice(p: { sizes?: { price?: number | null }[]; basePrice: number }) {
  const prices = (p.sizes || []).map((s) => Number(s.price)).filter((n) => n > 0);
  return prices.length ? Math.min(...prices) : p.basePrice;
}
export function startingPrice(products: (Parameters<typeof minimumPrice>[0] & {isActive?:boolean;id?:string})[]) {
  const amounts = products.filter(p=>p.isActive!==false && p.id!=="prod_base").map(minimumPrice).filter(n=>Number.isFinite(n)&&n>0);
  return amounts.length ? "From " + inr(Math.min(...amounts)) : "";
}
export function productPrice(p: Parameters<typeof minimumPrice>[0]) {
  const min = minimumPrice(p);
  return min > 0 ? `From ${inr(min)}` : "WhatsApp quote";
}

export const DISPLAY_BASE_POLICY =
  "We sell the miniature on its own. We don’t supply or sell display bases.";

export const FAQS: Faq[] = [
  {
    q: "What does a miniature cost?",
    a: "Choose a pet and size in Order Yours to see the current price. For custom gifts, ask us on WhatsApp.",
  },
  {
    q: "Is the display base included?",
    a: DISPLAY_BASE_POLICY,
  },
  {
    q: "Which photos should I send?",
    a: "Front, left, right and back views in daylight work best. Select several photos together. We’ll ask on WhatsApp if we need more.",
  },
  {
    q: "When do I pay?",
    a: "Pay the full amount upfront. Online checkout accepts UPI, cards and netbanking via Razorpay. We don’t offer cash on delivery.",
  },
  {
    q: "How do I approve my miniature?",
    a: "We’ll send the video and all order updates on WhatsApp. Reply there to approve or request changes before dispatch.",
  },
  {
    q: "Can I cancel?",
    a: "Contact us on WhatsApp within 24 hours of placing your order to request cancellation. The studio may approve a request only if work has not started. Once we begin making your miniature, we can’t cancel the order.",
  },
  {
    q: "How long does delivery take?",
    a: "Allow about 8 days for crafting and 3–9 days for shipping across India. Timing depends on photo availability, approval and your PIN code.",
  },
  {
    q: "What if my order arrives damaged?",
    a: "Send your order ID and a continuous unedited unboxing video showing the label and damage within 48 hours of delivery on WhatsApp or to orders@dikor.in for a repair or replacement.",
  },
];

export interface FlowStep {
  n: number;
  title: string;
  copy: string;
  eta?: string;
}

export const FLOW_STEPS: FlowStep[] = [
  { n: 1, title: "Choose your miniature", copy: "Pick a size, add a name and tell us about distinctive markings." },
  {
    n: 2,
    title: "Photos and payment",
    copy: "Upload photos now or later. We confirm custom gift quotes first. Pay in full before we start crafting.",
  },
  {
    n: 3,
    title: "We make your miniature",
    copy: "Our Jalandhar team sculpts, 3D prints and hand-paints your piece in about 8 days.",
    eta: "8 days to dispatch",
  },
  { n: 4, title: "Review your miniature", copy: "Watch the 360° video on WhatsApp. Reply to approve or request changes." },
  {
    n: 5,
    title: "Delivery to your door",
    copy: "After approval, we pack your piece in cushioning. Insured delivery takes 3–9 days across India.",
    eta: "11-17 days total",
  },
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
    return 2500;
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
