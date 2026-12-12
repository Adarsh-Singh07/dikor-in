import { NextRequest } from "next/server";
import { db } from "@/lib/store";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { deleteMediaObject } from "@/lib/storage";
import { sendPhotoPurgeNoticeEmail } from "@/lib/email";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin only", 403);

  const order = await db.getOrder(params.id);
  if (!order) return err("Order not found", 404);

  const photos = Array.isArray(order.photos) ? order.photos : [];
  const photoKeys = Array.isArray(order.photoKeys) ? order.photoKeys : [];

  if (photos.length <= 1 && photoKeys.length <= 1) {
    return err("Only the main recognition photo remains on this order.", 400);
  }

  const retainedPhotos = photos.slice(0, 1);
  const retainedKeys = photoKeys.slice(0, 1);

  const extraKeys = photoKeys.slice(1);
  const extraUrls = photos.slice(1);

  let deletedObjects = 0;
  for (let i = 0; i < Math.max(extraKeys.length, extraUrls.length); i++) {
    const key = extraKeys[i];
    const url = extraUrls[i];
    const target = key || url;
    if (!target || target.startsWith("data:") || target.startsWith("/images/")) continue;
    try {
      const res = await deleteMediaObject(null, target);
      if (res?.deleted) deletedObjects++;
    } catch (storageErr) {
      console.error("Failed to purge photo object:", target, storageErr);
    }
  }

  const purgedAt = new Date().toISOString();
  const updated = await db.updateOrder(
    params.id,
    {
      photos: retainedPhotos,
      photoKeys: retainedKeys,
      photosPurgedAt: purgedAt,
    },
    `Extra reference photos purged (${extraUrls.length} removed, main image preserved).`,
    me.name || "admin"
  );

  if (order.customerEmail) {
    const origin = req.headers.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "https://dikor.in";
    const trackingUrl = `${origin}/dashboard/orders/${order.id}?token=${order.trackingToken}`;
    sendPhotoPurgeNoticeEmail({
      to: order.customerEmail,
      customerName: order.customerName,
      orderId: order.id,
      title: order.title,
      retainedImageUrl: retainedPhotos[0] || "",
      trackingUrl,
    }).catch((mailErr) => console.error("Photo purge notice email failed:", mailErr));
  }

  return json({
    success: true,
    purgedCount: extraUrls.length,
    deletedObjects,
    order: updated || order,
  });
}
