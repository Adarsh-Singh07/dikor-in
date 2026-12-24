import { validatePhotos } from "@/lib/private-media";
import { limitRequest } from "@/lib/rate-limit";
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
  return json({ orders: me.role==="admin" ? orders : orders.map(order=>({...order,studioNotes:""})) });
}

// POST /api/orders :  customer or guest creates an order, or admin creates manual order
export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"orders",25,600);
  if (quota) return quota;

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
          title:
            typeof raw.title === "string" && raw.title.trim()
              ? raw.title.trim().slice(0, 100)
              : "Custom Keepsake",
          category: CATS.includes(raw.category as Category) ? (raw.category as Category) : category,
          sizeId: typeof raw.sizeId === "string" ? raw.sizeId : undefined,
          sizeLabel:
            typeof raw.sizeLabel === "string" && raw.sizeLabel.trim() ? raw.sizeLabel.trim() : "Standard",
          quantity: Math.max(1, Math.min(20, Math.round(Number(raw.quantity) || 1))),
          unitPrice: Math.max(0, Math.round(Number(raw.unitPrice) || 0)),
          advancePct: 100,
          subjectName: typeof raw.subjectName === "string" ? raw.subjectName.trim().slice(0, 60) : "",
          tagText: typeof raw.tagText === "string" ? raw.tagText.trim().slice(0, 40) : "",
          notes: typeof raw.notes === "string" ? raw.notes.trim().slice(0, 400) : "",
          imageUrl: typeof raw.imageUrl === "string" ? raw.imageUrl : undefined,
        }))
    : [];

  // Re-price the entire cart server-side. A custom quote defers the entire payment.
  let validPrice = 0;
  if (cleanItems.length) {
    if (cleanItems.length !== items.length) return err("Please review your cart.", 400);
    const products = await db.getProducts();
    for (const item of cleanItems) {
      const product = products.find((p) => p.id === item.productId);
      const size = product?.sizes.find((s) => s.id === item.sizeId);
      if (!product || (product.sizes.length && !size) || (!product.sizes.length && item.sizeId)) {
        return err("This option is unavailable. Remove it from your cart and choose again.", 409);
      }
      const unitPrice = Math.round(size?.price || product.basePrice || 0);
      if (unitPrice !== item.unitPrice || unitPrice < 0)
        return err("Prices changed. Please remove the item and add it again.", 409);
      item.unitPrice = unitPrice;
      item.title = product.title;
      item.imageUrl=product.imageUrl;
      item.category=product.category as Category;
      item.sizeLabel = size?.label || "Standard";
      item.tagText = "";
    }
    if (cleanItems.every((it) => it.unitPrice > 0))
      validPrice = cleanItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
  } else if (me?.role === "admin" && Number.isFinite(Number(price)) && Number(price) >= 0) {
    validPrice = Math.round(Number(price));
  } else return err("Choose an item first.", 400);
  const validAdvPct = 100;

  // Determine owner details
  const name = customerName || (me ? me.name : "Guest Customer");
  const email = me?.role==="customer" ? me.email : customerEmail || null;
  const phone = customerPhone || (me && me.role !== "admin" ? me.phone : null);
  const manual = me?.role === "admin" && !cleanItems.length;
  const orderSource = manual ? source || "manual_admin" : source === "whatsapp" ? "whatsapp" : "web";

  const cleanPhotos = Array.isArray(photos)
    ? photos.filter((p): p is string => typeof p === "string" && p.trim().length > 0).slice(0, 12)
    : [];
  if(!await validatePhotos(cleanPhotos,me?.id)) return err("Please upload your own order photos.",400);
  const cleanPhotoKeys=cleanPhotos;
  const order = await db.createOrder({
    userId: me && !manual ? me.id : null,
    customerName: String(name).trim(),
    customerEmail: email ? String(email).trim().toLowerCase() : null,
    customerPhone: phone ? String(phone).trim() : null,
    source: orderSource,
    title: String(title).trim().slice(0, 100),
    category,
    subjectName: subjectName ? String(subjectName).trim() : "",
    tagText: me?.role === "admin" && tagText ? String(tagText).trim() : "",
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
    const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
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
    }).catch((mailErr) => console.error("Order confirmation email failed"));
  }

  return json({ order }, 201);
}
