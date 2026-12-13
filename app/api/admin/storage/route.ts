import { NextRequest } from "next/server";
import { getSessionUser, json, err } from "@/lib/api-lib";
import { getStorageUsageSummary } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const me = await getSessionUser(req);
  if (!me) return err("Not signed in", 401);
  if (me.role !== "admin") return err("Admin unauthorized", 403);
  const summary = await getStorageUsageSummary().catch(() => null);
  return json({ summary });
}
