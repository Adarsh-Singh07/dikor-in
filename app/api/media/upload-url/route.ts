import {privateUpload} from "@/lib/private-media";
import { limitRequest } from "@/lib/rate-limit";
import { NextRequest } from "next/server";
import { err, getSessionUser, json } from "@/lib/api-lib";
import { clientIpFrom, rateLimit } from "@/lib/rate-limit";
import {
  MAX_MEDIA_SIZE_BYTES,
  createMediaUploadUrl,
  isAllowedMediaType,
  normalizeMediaMimeType,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

// Uploads require an authenticated session so guest visitors do not consume
// storage quota; guests share photos directly in WhatsApp instead.
const ALLOWED_FOLDERS = ["uploads", "orders", "proof-videos", "references", "gifting"];

// POST /api/media/upload-url
export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"media/upload-url",40,600);
  if (quota) return quota;

  const me = await getSessionUser(req);
  if (!me) {
    return err("Please sign in to upload photos or media.", 401);
  }

  const limited = rateLimit(`upload-url:${me.id}:${clientIpFrom(req.headers)}`, 40, 10 * 60_000);
  if (!limited.allowed) {
    return new Response(
      JSON.stringify({ error: "Too many upload requests. Please wait a moment and try again." }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          "Retry-After": String(limited.retryAfterSeconds),
        },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return err("Invalid JSON request body", 400);
  }

  const filename = typeof body.filename === "string" ? body.filename.trim() : "";
  const rawContentType = typeof body.contentType === "string" ? body.contentType : "";
  const contentType = normalizeMediaMimeType(rawContentType);
  const sizeBytes = Number(body.sizeBytes);
  const folder = typeof body.folder === "string" ? body.folder.trim() : "uploads";

  if (!filename) {
    return err("filename is required", 400);
  }
  if (!ALLOWED_FOLDERS.includes(folder)) {
    return err("Unknown upload folder", 400);
  }
  if (!isAllowedMediaType(contentType)) {
    return err(
      "Unsupported file type. Allowed formats: JPG, PNG, WebP, GIF, MP4, WebM, QuickTime.",
      400
    );
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return err("sizeBytes must be a positive number", 400);
  }
  if (sizeBytes > MAX_MEDIA_SIZE_BYTES) {
    return err("File exceeds the 75 MB (78,643,200 bytes) maximum limit", 413);
  }

  try {
    if (folder!=="gifting" || me.role!=="admin") {
      if(me.role!=="admin" && !contentType.startsWith("image/")) return err("Please choose a photo.",400);
      return json(await privateUpload(me.id,contentType,Math.round(sizeBytes)));
    }
    if(!contentType.startsWith("image/")) return err("Please choose a product image.",400);
    const signed = await createMediaUploadUrl({
      filename,
      contentType,
      sizeBytes: Math.round(sizeBytes),
      folder,
    });

    return json({
      ...signed,
      url: signed.publicUrl,
    });
  } catch (error) {
    console.error("Media upload unavailable:", error instanceof Error ? error.message : String(error));
    return err("Could not upload this file. Please retry or contact the studio.",503);
  }
}
