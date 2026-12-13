import { NextRequest } from "next/server";
import { db, type Category } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { sendOrderConfirmationEmail } from "@/lib/email";

const CATS: Category[] = ["Dogs", "Cats", "Gifting", "Humans", "Pets", "Kids", "Decor"];

// GET /api/orders :  customer: own orders · admin: all
export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);

  const orders = me.role === "admin" ? await db.getOrders() : await db.getOrdersByUser(me.id, me.email);
  return json({ orders });
}

// POST /api/orders :  customer or guest creates an order, or admin creates manual order
export async function POST(req: NextRequest) {
  const me = await getSessionUser(req);
  const body = await req.json().catch(() => ({}));

  const {
    title,
    category,
    description,
    photos,
    photoKeys,
    size,
    price,
    city,
    customerName,
    customerEmail,
    customerPhone,
    source,
    subjectName,
    tagText,
    advancePct,
    items,
  } = body;

  if (!title || !String(title).trim()) return err("Give your keepsake a title", 400);
  if (!CATS.includes(category)) return err("Pick a valid category", 400);

  const cleanItems = Array.isArray(items)
    ? items
        .filter((it: unknown) => it && typeof it === "object")
        .slice(0, 20)
        .map((raw: Record<string, unknown>, idx: number) => ({
          id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `item_${idx + 1}`,
          productId: typeof raw.productId === "string" ? raw.productId : undefined,
          title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 100) : "Custom Keepsake",
          category: CATS.includes(raw.category as Category) ? (raw.category as Category) : category,
          sizeId: typeof raw.sizeId === "string" ? raw.sizeId : undefined,
          sizeLabel: typeof raw.sizeLabel === "string" && raw.sizeLabel.trim() ? raw.sizeLabel.trim() : "Standard",
          quantity: Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1))),
          unitPrice: Math.max(0, Math.round(Number(raw.unitPrice) || 0)),
          advancePct: Math.min(100, Math.max(10, Math.round(Number(raw.advancePct) || 75))),
          subjectName: typeof raw.subjectName === "string" ? raw.subjectName.trim().slice(0, 60) : "",
          tagText: typeof raw.tagText === "string" ? raw.tagText.trim().slice(0, 40) : "",
          notes: typeof raw.notes === "string" ? raw.notes.trim().slice(0, 400) : "",
          imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl : undefined,
        }))
    : [];

  const cartSum = cleanItems.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
  const priceNum = cleanItems.length > 0 ? cartSum : Number(price);
  const hasAnyPricedItem = cleanItems.some((it) => it.unitPrice >= 100);
  const validPrice =
    category === "Gifting" || category === "Decor"
      ? Number.isFinite(priceNum) && (priceNum >= 100 || hasAnyPricedItem)
        ? Math.round(priceNum)
        : 0
      : Number.isFinite(priceNum) && priceNum >= 100
        ? Math.round(priceNum)
        : 2600;

  // Enforce advancePct within [10..100] (respecting admin minimum or customer chosen 70-100%)
  const reqAdv = Number(advancePct);
  const validAdvPct = Number.isFinite(reqAdv) ? Math.min(100, Math.max(10, Math.round(reqAdv))) : 75;

  // Determine owner details
  const name = customerName || (me ? me.name : "Guest Customer");
  const email = customerEmail || (me ? me.email : null);
  const phone = customerPhone || (me ? me.phone : null);
  const orderSource = source || (me?.role === "admin" ? "manual_admin" : "web");

  const cleanPhotos = Array.isArray(photos)
    ? photos.filter((p): p is string => typeof p === "string" && p.trim().length > 0).slice(0, 12)
    : [];
  const cleanPhotoKeys = Array.isArray(photoKeys)
    ? photoKeys.filter((k): k is string => typeof k === "string" && k.trim().length > 0).slice(0, 12)
    : [];

  const order = await db.createOrder({
    userId: me ? me.id : null,
    customerName: String(name).trim(),
    customerEmail: email ? String(email).trim().toLowerCase() : null,
    customerPhone: phone ? String(phone).trim() : null,
    source: orderSource,
    title: String(title).trim().slice(0, 100),
    category,
    subjectName: subjectName ? String(subjectName).trim() : "",
    tagText: tagText ? String(tagText).trim() : "",
    description: String(description || "").slice(0, 3000),
    photos: cleanPhotos,
    photoKeys: cleanPhotoKeys,
    size: String(size || '5" · Custom Keepsake'),
    price: validPrice,
    advancePct: validAdvPct,
    city: String(city || "Pan India").slice(0, 80),
    items: cleanItems,
  });

  if (order.customerEmail) {
    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
    const trackingUrl = `${origin}/dashboard/orders/${order.id}?token=${order.trackingToken}`;
    sendOrderConfirmationEmail({
      to: order.customerEmail,
      customerName: order.customerName,
      orderId: order.id,
      title: order.title,
      size: order.size,
      totalPrice: order.totalPrice,
      advanceAmount: order.advanceAmount,
      trackingUrl,
    }).catch((mailErr) => console.error("Order confirmation email failed:", mailErr));
  }

  return json({ order }, 201);
}
