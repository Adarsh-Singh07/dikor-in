import {privateUpload} from "@/lib/private-media";
import { limitRequest } from "@/lib/rate-limit";
import { NextRequest } from "next/server";
import { err, getSessionUser, json } from "@/lib/api-lib";
import {
  MAX_MEDIA_SIZE_BYTES,
  isAllowedMediaType,
  normalizeMediaMimeType,
  uploadBufferDirect,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = ["uploads", "orders", "proof-videos", "references", "gifting"];

// POST /api/media/upload (authenticated multipart/form-data or raw binary fallback)
export async function POST(req: NextRequest) {
  const quota = await limitRequest(req,"media/upload",40,600);
  if (quota) return quota;

  const me = await getSessionUser(req);
  if (!me) {
    return err("Please sign in to upload photos or media.", 401);
  }
  const reqContentType = (req.headers.get("content-type") || "").toLowerCase();

  let buffer: Buffer;
  let filename = "upload";
  let contentType = "";
  let folder = "uploads";

  try {
    if (reqContentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const fileEntry = formData.get("file");
      if (!fileEntry || typeof fileEntry === "string" || typeof fileEntry.arrayBuffer !== "function") {
        return err("Missing file field in multipart form data", 400);
      }

      const rawName = (fileEntry as File).name || formData.get("filename");
      filename = typeof rawName === "string" && rawName.trim() ? rawName.trim() : "upload";

      const rawType = fileEntry.type || formData.get("contentType");
      contentType = normalizeMediaMimeType(typeof rawType === "string" ? rawType : "");

      const rawFolder = formData.get("folder");
      if (typeof rawFolder === "string" && rawFolder.trim()) {
        folder = rawFolder.trim();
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
      if (fileEntry.size <= 0) {
        return err("Uploaded file is empty", 400);
      }
      if (fileEntry.size > MAX_MEDIA_SIZE_BYTES) {
        return err("File exceeds the 75 MB (78,643,200 bytes) maximum limit", 413);
      }

      buffer = Buffer.from(await fileEntry.arrayBuffer());
    } else {
      contentType = normalizeMediaMimeType(reqContentType);
      if (!isAllowedMediaType(contentType)) {
        return err(
          "Unsupported Content-Type. Allowed formats: JPG, PNG, WebP, GIF, MP4, WebM, QuickTime.",
          400
        );
      }

      const contentLength = Number(req.headers.get("content-length") || 0);
      if (contentLength > MAX_MEDIA_SIZE_BYTES) {
        return err("File exceeds the 75 MB (78,643,200 bytes) maximum limit", 413);
      }

      filename =
        req.headers.get("x-filename")?.trim() ||
        req.nextUrl.searchParams.get("filename")?.trim() ||
        "upload";
      folder =
        req.headers.get("x-folder")?.trim() ||
        req.nextUrl.searchParams.get("folder")?.trim() ||
        "uploads";
      if (!ALLOWED_FOLDERS.includes(folder)) {
        return err("Unknown upload folder", 400);
      }

      buffer = Buffer.from(await req.arrayBuffer());
      if (buffer.byteLength <= 0) {
        return err("Request body is empty", 400);
      }
      if (buffer.byteLength > MAX_MEDIA_SIZE_BYTES) {
        return err("File exceeds the 75 MB (78,643,200 bytes) maximum limit", 413);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to parse upload payload";
    return err(message, 400);
  }

  try {
    if (folder!=="gifting" || me.role!=="admin") {
      if(me.role!=="admin" && !contentType.startsWith("image/")) return err("Please choose a photo.",400);
      return json(await privateUpload(me.id,contentType,buffer.byteLength,buffer));
    }
    if(!contentType.startsWith("image/")) return err("Please choose a product image.",400);
    const uploaded = await uploadBufferDirect({
      buffer,
      filename,
      contentType,
      folder,
    });

    return json(
      {
        publicUrl: uploaded.publicUrl,
        url: uploaded.publicUrl,
        key: uploaded.key,
        provider: uploaded.provider,
        sizeBytes: uploaded.sizeBytes,
        contentType,
      },
      201
    );
  } catch (error) {
    console.error("Media upload unavailable:", error instanceof Error ? error.message : String(error));
    return err("Could not upload this file. Please retry or contact the studio.",503);
  }
}
