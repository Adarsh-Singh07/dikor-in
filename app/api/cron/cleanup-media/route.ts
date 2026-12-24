import {reconcilePayments} from "@/lib/settlement";
import crypto from "crypto";
import { NextRequest } from "next/server";
import { err, getSessionUser, json } from "@/lib/api-lib";
import { dikorDB } from "@/lib/db";
import { deleteMediaObject } from "@/lib/storage";

export const dynamic = "force-dynamic";

function isValidCronBearer(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim() || "";
  if (!secret || secret.startsWith("your_")) return false;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;

  const expectedBuf = Buffer.from(secret, "utf8");
  const tokenBuf = Buffer.from(token, "utf8");
  if (expectedBuf.length !== tokenBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, tokenBuf);
}

async function isAuthorized(req: NextRequest): Promise<boolean> {
  if (isValidCronBearer(req.headers.get("authorization"))) {
    return true;
  }
  if(req.method==="GET")return false;
  const me = await getSessionUser(req);
  return Boolean(me && me.role === "admin");
}

async function handleCleanup(req: NextRequest, requestedDays?: number) {
  if (!(await isAuthorized(req))) {
    return err("Unauthorized", 401);
  }

  if(req.method==="GET") await reconcilePayments().catch(()=>console.error("Payment reconciliation failed"));
  const daysParam = Number(req.nextUrl.searchParams.get("days"));
  const retentionDays =
    Number.isFinite(requestedDays) && (requestedDays as number) >= 1
      ? Math.floor(requestedDays as number)
      : Number.isFinite(daysParam) && daysParam >= 1
        ? Math.floor(daysParam)
        : 7;

  const expiredOrders = await dikorDB.getOrdersWithExpiredProofVideos(retentionDays);
  const processedOrderIds: string[] = [];
  const errors: { orderId: string; error: string }[] = [];
  let deletedCount = 0;

  for (const order of expiredOrders) {
    const target = (order.proofVideoPath || order.approvalVideoUrl || "").trim();
    try {
      if (target) {
        await deleteMediaObject(order.proofVideoProvider, target);
      }

      await dikorDB.updateOrder(
        order.id,
        {
          approvalVideoUrl: null,
          proofVideoPath: null,
          proofVideoDeletedAt: new Date().toISOString(),
        },
        `Expired 360-degree proof video deleted after ${retentionDays}+ days post-delivery (reference photos and invoice retained).`,
        "system:cron"
      );

      processedOrderIds.push(order.id);
      deletedCount += 1;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      errors.push({ orderId: order.id, error: msg });
      console.error(`[/api/cron/cleanup-media] Failed for order ${order.id}:`, msg);
    }
  }

  return json({
    success: errors.length === 0,
    retentionDays,
    checked: expiredOrders.length,
    deletedCount,
    failedCount: errors.length,
    processedOrderIds,
    errors,
  });
}

// GET /api/cron/cleanup-media (invoked by Vercel Cron)
export async function GET(req: NextRequest) {
  return handleCleanup(req);
}

// POST /api/cron/cleanup-media (invoked manually by Admin or external scheduler)
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const days = typeof body?.days === "number" ? body.days : undefined;
  return handleCleanup(req, days);
}
