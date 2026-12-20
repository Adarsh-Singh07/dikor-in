export type Role = "customer" | "admin";
export type Category = "Dogs" | "Cats" | "Gifting" | "Humans" | "Pets" | "Kids" | "Decor";

export type OrderStatus =
  | "photos_received"
  | "advance_pending"
  | "advance_paid"
  | "in_production"
  | "approval_shared"
  | "changes_requested"
  | "approved"
  | "balance_pending"
  | "balance_paid"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  city?: string;
  pincode?: string;
  address?: string;
  password?: string;
  role: Role;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId?: string;
  title: string;
  category: Category;
  sizeId?: string;
  sizeLabel: string;
  quantity: number;
  unitPrice: number;
  advancePct: number;
  subjectName?: string;
  tagText?: string;
  notes?: string;
  imageUrl?: string;
}

export interface OrderEvent {
  at: string;
  status: OrderStatus;
  note?: string;
  by?: string;
}

export interface Order {
  id: string;
  trackingToken: string;
  userId: string | null;
  customerName: string;
  customerEmail: string | null;
  customerPhone: string | null;
  source: "web" | "whatsapp" | "instagram" | "manual_admin";
  title: string;
  category: Category;
  subjectName?: string;
  tagText?: string;
  description: string;
  photos: string[];
  photoKeys?: string[];
  size: string;
  material: string;
  city: string;
  status: OrderStatus;
  totalPrice: number;
  advancePct: number;
  advanceAmount: number;
  balanceAmount: number;
  advancePaid: boolean;
  balancePaid: boolean;
  timelineDays: number;
  approvalVideoUrl: string | null;
  proofVideoPath?: string | null;
  proofVideoProvider?: string | null;
  deliveredAt?: string | null;
  proofVideoDeletedAt?: string | null;
  photosPurgedAt?: string | null;
  approvalPhotos: string[];
  studioNotes: string;
  revisionCount: number;
  trackingNumber: string | null;
  courierPartner: string | null;
  items?: OrderItem[];
  events: OrderEvent[];
  createdAt: string;
  updatedAt: string;
}

export const PIPELINE_STEPS: { key: string; label: string; statuses: OrderStatus[]; blurb: string }[] = [
  {
    key: "photos",
    label: "Order received",
    statuses: ["photos_received", "advance_pending"],
    blurb: "We’ll contact you on WhatsApp.",
  },
  {
    key: "advance",
    label: "Payment received",
    statuses: ["advance_paid"],
    blurb: "Your order is confirmed.",
  },
  {
    key: "production",
    label: "Printing & painting",
    statuses: ["in_production"],
    blurb: "Sculpted, PLA 3D printed, and hand-painted in our Jalandhar studio (ready in 8 days).",
  },
  {
    key: "approval",
    label: "WhatsApp review",
    statuses: ["approval_shared", "changes_requested"],
    blurb: "Reply to the studio on WhatsApp.",
  },
  {
    key: "approved",
    label: "You approved it",
    statuses: ["approved", "balance_pending"],
    blurb: "Getting ready to ship.",
  },
  {
    key: "balance",
    label: "Paid",
    statuses: ["balance_paid"],
    blurb: "Balance cleared. Packed in insured cushioned protective packaging for dispatch.",
  },
  {
    key: "shipped",
    label: "Shipped",
    statuses: ["shipped"],
    blurb: "On its way across India (11-17 days total turnaround).",
  },
  {
    key: "delivered",
    label: "Delivered",
    statuses: ["delivered"],
    blurb: "Delivered safely to your doorstep.",
  },
];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  photos_received: "Order received",
  advance_pending: "Payment due",
  advance_paid: "Payment received",
  in_production: "Printing & painting",
  approval_shared: "WhatsApp review",
  changes_requested: "Changes requested",
  approved: "Approved by customer",
  balance_pending: "Payment due",
  balance_paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Order cancelled",
};

export const CATEGORIES: { key: "Dogs" | "Cats" | "Gifting"; tagline: string; from: string }[] = [
  { key: "Dogs", tagline: "Lifelike 5\" and 6\" dog keepsakes", from: "₹2,600" },
  { key: "Cats", tagline: "Hand-painted 5\" and 6\" cat miniatures", from: "₹2,600" },
  { key: "Gifting", tagline: "Custom 3D gifts quoted on WhatsApp", from: "Confirmed on WhatsApp" },
];

export const inr = (n: number) => "₹" + (n || 0).toLocaleString("en-IN");
export const advanceAmount = (o: { totalPrice: number; advancePct: number }) =>
  o.totalPrice ? Math.round((o.totalPrice * (o.advancePct || 100)) / 100) : 0;
export const balanceAmount = (o: { totalPrice: number; advancePct: number }) =>
  o.totalPrice ? o.totalPrice - advanceAmount(o) : 0;

export function publicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    city: u.city || "",
    pincode: u.pincode || "",
    address: u.address || "",
    role: u.role,
  };
}
