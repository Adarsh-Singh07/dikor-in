import { NextRequest } from "next/server";
import { err, json } from "@/lib/api-lib";
import {
  MAX_MEDIA_SIZE_BYTES,
  createMediaUploadUrl,
  isAllowedMediaType,
  normalizeMediaMimeType,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

// POST /api/media/upload-url
export async function POST(req: NextRequest) {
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
    const message = error instanceof Error ? error.message : "Failed to prepare upload URL";
    console.error("[/api/media/upload-url] Error:", message);
    return err(message, 503);
  }
}
