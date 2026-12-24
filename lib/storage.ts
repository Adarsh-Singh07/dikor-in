import crypto from "crypto";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { query } from "./pg";

export const MAX_MEDIA_SIZE_BYTES = 78643200; // 75 MB (75 * 1024 * 1024)
export const R2_LIMIT_BYTES = Math.floor(9.5 * 1024 * 1024 * 1024); // 9.5 GB soft threshold (10 GB free tier)
export const SUPABASE_LIMIT_BYTES = 950 * 1024 * 1024; // 950 MB soft threshold (1 GB free tier)
export const DEFAULT_MEDIA_BUCKET = "dikor-media";

export const ALLOWED_MEDIA_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type MediaProvider = "r2" | "supabase";

export interface ProviderUsage {
  configured: boolean;
  usedBytes: number;
  limitBytes: number;
  objectCount: number;
  available: boolean;
}

export interface StorageUsageSummary {
  activeProvider: MediaProvider | "none";
  r2: ProviderUsage;
  supabase: ProviderUsage;
}

export interface SignedMediaUploadResult {
  provider: MediaProvider;
  key: string;
  uploadUrl: string;
  method: "PUT";
  publicUrl: string;
  expiresIn: number;
  headers: Record<string, string>;
  fallbackUrl: string;
  maxBytes: number;
}

export interface DirectMediaUploadResult {
  provider: MediaProvider;
  key: string;
  publicUrl: string;
  sizeBytes: number;
}

function isRealSecret(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("your_")) return false;
  return true;
}

export function normalizeMediaMimeType(raw?: string | null): string {
  const clean = (raw || "").split(";")[0].trim().toLowerCase();
  if (clean === "image/jpg") return "image/jpeg";
  return clean;
}

export function isAllowedMediaType(raw?: string | null): boolean {
  const normalized = normalizeMediaMimeType(raw);
  return (ALLOWED_MEDIA_MIME_TYPES as readonly string[]).includes(normalized);
}

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const bucket = process.env.R2_BUCKET_NAME?.trim() || DEFAULT_MEDIA_BUCKET;
  let rawEndpoint = process.env.R2_ENDPOINT_URL?.trim().replace(/\/+$/, "") || "";
  if (rawEndpoint && bucket && rawEndpoint.endsWith(`/${bucket}`)) {
    rawEndpoint = rawEndpoint.slice(0, -(`/${bucket}`).length);
  }
  const endpoint = isRealSecret(rawEndpoint)
    ? rawEndpoint
    : isRealSecret(accountId)
      ? `https://${accountId}.r2.cloudflarestorage.com`
      : "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  const publicUrl = (process.env.R2_PUBLIC_URL?.trim() || "https://media.dikor.in").replace(/\/+$/, "");

  const configured =
    isRealSecret(endpoint) &&
    isRealSecret(accessKeyId) &&
    isRealSecret(secretAccessKey);

  return { configured, endpoint, accessKeyId, secretAccessKey, bucket, publicUrl };
}

function getSupabaseStorageConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  const key = isRealSecret(serviceKey) ? serviceKey : isRealSecret(anonKey) ? anonKey : "";
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_MEDIA_BUCKET;
  const configured = isRealSecret(url) && isRealSecret(key);
  return { configured, url, key, bucket };
}

function createR2Client(): { client: S3Client; bucket: string; publicUrl: string } | null {
  const cfg = getR2Config();
  if (!cfg.configured) return null;
  const client = new S3Client({
    region: "auto",
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  return { client, bucket: cfg.bucket, publicUrl: cfg.publicUrl };
}

function createSupabaseStorageClient(): {
  client: SupabaseClient;
  bucket: string;
  url: string;
} | null {
  const cfg = getSupabaseStorageConfig();
  if (!cfg.configured) return null;
  const client = createClient(cfg.url, cfg.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return { client, bucket: cfg.bucket, url: cfg.url };
}

function extensionFromMime(mime: string, filename: string): string {
  const extMatch = filename.trim().toLowerCase().match(/\.([a-z0-9]{2,6})$/);
  if (extMatch) return extMatch[1];
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "video/mp4":
      return "mp4";
    case "video/webm":
      return "webm";
    case "video/quicktime":
      return "mov";
    default:
      return "bin";
  }
}

function buildObjectKey(folder: string | undefined, filename: string, mime: string): string {
  const cleanFolder = (folder || "uploads")
    .toLowerCase()
    .replace(/\.\./g, "")
    .replace(/[^a-z0-9/_-]/g, "-")
    .replace(/^\/+|\/+$/g, "") || "uploads";

  const ext = extensionFromMime(mime, filename);
  const baseName = filename
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "media";

  const stamp = Date.now().toString(36);
  const rand = crypto.randomBytes(4).toString("hex");
  return `${cleanFolder}/${stamp}-${rand}-${baseName}.${ext}`;
}

async function getR2Usage(): Promise<ProviderUsage> {
  const r2 = createR2Client();
  if (!r2) {
    return {
      configured: false,
      usedBytes: 0,
      limitBytes: R2_LIMIT_BYTES,
      objectCount: 0,
      available: false,
    };
  }

  try {
    let usedBytes = 0;
    let objectCount = 0;
    let continuationToken: string | undefined;
    let page = 0;

    do {
      const resp = await r2.client.send(
        new ListObjectsV2Command({
          Bucket: r2.bucket,
          MaxKeys: 1000,
          ContinuationToken: continuationToken,
        })
      );
      for (const item of resp.Contents || []) {
        usedBytes += Number(item.Size) || 0;
        objectCount += 1;
      }
      continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
      page += 1;
    } while (continuationToken && page < 10);

    return {
      configured: true,
      usedBytes,
      limitBytes: R2_LIMIT_BYTES,
      objectCount,
      available: usedBytes < R2_LIMIT_BYTES,
    };
  } catch (err) {
    console.error("[Storage] Failed to check R2 usage:", err);
    return {
      configured: true,
      usedBytes: 0,
      limitBytes: R2_LIMIT_BYTES,
      objectCount: 0,
      available: false,
    };
  }
}

async function getSupabaseUsage(): Promise<ProviderUsage> {
  const cfg = getSupabaseStorageConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      usedBytes: 0,
      limitBytes: SUPABASE_LIMIT_BYTES,
      objectCount: 0,
      available: false,
    };
  }

  try {
    const res = await query(
      `SELECT COALESCE(SUM((metadata->>'size')::bigint), 0) AS total_bytes, COUNT(*)::int AS object_count
       FROM storage.objects
       WHERE bucket_id = $1`,
      [cfg.bucket]
    );
    if (res && res.rows.length > 0) {
      const usedBytes = Number(res.rows[0].total_bytes) || 0;
      const objectCount = Number(res.rows[0].object_count) || 0;
      return {
        configured: true,
        usedBytes,
        limitBytes: SUPABASE_LIMIT_BYTES,
        objectCount,
        available: usedBytes < SUPABASE_LIMIT_BYTES,
      };
    }
  } catch (err) {
    console.error("[Storage] Failed to check Supabase storage usage:", err);
  }

  return {
    configured: true,
    usedBytes: 0,
    limitBytes: SUPABASE_LIMIT_BYTES,
    objectCount: 0,
    available: true,
  };
}

export async function getStorageUsageSummary(): Promise<StorageUsageSummary> {
  const [r2, supabase] = await Promise.all([getR2Usage(), getSupabaseUsage()]);

  let activeProvider: MediaProvider | "none" = "none";
  if (r2.configured && r2.available) {
    activeProvider = "r2";
  } else if (supabase.configured && supabase.available) {
    activeProvider = "supabase";
  } else if (r2.configured) {
    activeProvider = "r2";
  } else if (supabase.configured) {
    activeProvider = "supabase";
  }

  return { activeProvider, r2, supabase };
}

async function selectProviderOrder(incomingSizeBytes = 0): Promise<MediaProvider[]> {
  const summary = await getStorageUsageSummary();
  const order: MediaProvider[] = [];

  const r2CanFit =
    summary.r2.configured &&
    summary.r2.available &&
    summary.r2.usedBytes + incomingSizeBytes <= summary.r2.limitBytes;
  const supabaseCanFit =
    summary.supabase.configured &&
    summary.supabase.available &&
    summary.supabase.usedBytes + incomingSizeBytes <= summary.supabase.limitBytes;

  if (r2CanFit) {
    order.push("r2");
    if (summary.supabase.configured) order.push("supabase");
  } else if (supabaseCanFit) {
    order.push("supabase");
    if (summary.r2.configured) order.push("r2");
  } else {
    if (summary.r2.configured) order.push("r2");
    if (summary.supabase.configured) order.push("supabase");
  }

  return order;
}

function validateUploadInputs(contentType: string, sizeBytes: number) {
  const mime = normalizeMediaMimeType(contentType);
  if (!isAllowedMediaType(mime)) {
    throw new Error(
      `Unsupported media type "${contentType}". Allowed types: JPG, PNG, WebP, GIF, MP4, WebM, QuickTime.`
    );
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    throw new Error("File size must be greater than 0 bytes.");
  }
  if (sizeBytes > MAX_MEDIA_SIZE_BYTES) {
    throw new Error(`File exceeds maximum size limit of 75 MB (${MAX_MEDIA_SIZE_BYTES} bytes).`);
  }
  return mime;
}

export async function createMediaUploadUrl(input: {
  filename: string;
  contentType: string;
  sizeBytes: number;
  folder?: string;
}): Promise<SignedMediaUploadResult> {
  const mime = validateUploadInputs(input.contentType, input.sizeBytes);
  const key = buildObjectKey(input.folder, input.filename || "media", mime);
  const providers = await selectProviderOrder(input.sizeBytes);

  if (providers.length === 0) {
    throw new Error("No media storage provider is configured (R2 or Supabase Storage).");
  }

  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "r2") {
        const r2 = createR2Client();
        if (!r2) continue;
        const command = new PutObjectCommand({
          Bucket: r2.bucket,
          Key: key,
          ContentType: mime,
          ContentLength: input.sizeBytes,
        });
        const uploadUrl = await getSignedUrl(r2.client, command, { expiresIn: 900 });
        return {
          provider: "r2",
          key,
          uploadUrl,
          method: "PUT",
          publicUrl: `${r2.publicUrl}/${key}`,
          expiresIn: 900,
          headers: {
            "Content-Type": mime,
          },
          fallbackUrl: "/api/media/upload",
          maxBytes: MAX_MEDIA_SIZE_BYTES,
        };
      }

      if (provider === "supabase") {
        const sb = createSupabaseStorageClient();
        if (!sb) continue;
        const { data, error } = await sb.client.storage.from(sb.bucket).createSignedUploadUrl(key);
        if (error || !data?.signedUrl) {
          throw new Error(error?.message || "Supabase failed to create signed upload URL");
        }
        const { data: pub } = sb.client.storage.from(sb.bucket).getPublicUrl(key);
        return {
          provider: "supabase",
          key,
          uploadUrl: data.signedUrl,
          method: "PUT",
          publicUrl: pub.publicUrl,
          expiresIn: 7200,
          headers: {
            "Content-Type": mime,
          },
          fallbackUrl: "/api/media/upload",
          maxBytes: MAX_MEDIA_SIZE_BYTES,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${provider}: ${msg}`);
      console.error(`[Storage] createMediaUploadUrl failed on ${provider}:`, msg);
    }
  }

  throw new Error(`Failed to generate signed upload URL (${errors.join("; ")})`);
}

export async function uploadBufferDirect(input: {
  buffer: Buffer | Uint8Array;
  filename: string;
  contentType: string;
  folder?: string;
}): Promise<DirectMediaUploadResult> {
  const buf = Buffer.isBuffer(input.buffer) ? input.buffer : Buffer.from(input.buffer);
  const mime = validateUploadInputs(input.contentType, buf.byteLength);
  const key = buildObjectKey(input.folder, input.filename || "media", mime);
  const providers = await selectProviderOrder(buf.byteLength);

  if (providers.length === 0) {
    throw new Error("No media storage provider is configured (R2 or Supabase Storage).");
  }

  const errors: string[] = [];

  for (const provider of providers) {
    try {
      if (provider === "r2") {
        const r2 = createR2Client();
        if (!r2) continue;
        await r2.client.send(
          new PutObjectCommand({
            Bucket: r2.bucket,
            Key: key,
            Body: buf,
            ContentType: mime,
            ContentLength: buf.byteLength,
          })
        );
        return {
          provider: "r2",
          key,
          publicUrl: `${r2.publicUrl}/${key}`,
          sizeBytes: buf.byteLength,
        };
      }

      if (provider === "supabase") {
        const sb = createSupabaseStorageClient();
        if (!sb) continue;
        const { error } = await sb.client.storage.from(sb.bucket).upload(key, buf, {
          contentType: mime,
          upsert: true,
        });
        if (error) {
          throw new Error(error.message);
        }
        const { data: pub } = sb.client.storage.from(sb.bucket).getPublicUrl(key);
        return {
          provider: "supabase",
          key,
          publicUrl: pub.publicUrl,
          sizeBytes: buf.byteLength,
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${provider}: ${msg}`);
      console.error(`[Storage] uploadBufferDirect failed on ${provider}:`, msg);
    }
  }

  throw new Error(`Failed to upload media (${errors.join("; ")})`);
}

function resolveDeleteTarget(
  providerHint: string | null | undefined,
  keyOrUrl: string
): { provider: MediaProvider | "external"; key: string } {
  const raw = (keyOrUrl || "").trim();
  if (!raw || raw.startsWith("data:")) {
    return { provider: "external", key: raw };
  }

  const r2Cfg = getR2Config();
  const sbCfg = getSupabaseStorageConfig();
  const normalizedHint =
    providerHint === "r2" || providerHint === "supabase" ? providerHint : null;

  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    if (r2Cfg.publicUrl && raw.startsWith(`${r2Cfg.publicUrl}/`)) {
      return {
        provider: "r2",
        key: decodeURIComponent(raw.slice(r2Cfg.publicUrl.length + 1)),
      };
    }
    const sbMarker = `/storage/v1/object/public/${sbCfg.bucket}/`;
    const sbIdx = raw.indexOf(sbMarker);
    if (sbIdx !== -1) {
      return {
        provider: "supabase",
        key: decodeURIComponent(raw.slice(sbIdx + sbMarker.length).split("?")[0]),
      };
    }
    if (normalizedHint) {
      try {
        const parsed = new URL(raw);
        return {
          provider: normalizedHint,
          key: decodeURIComponent(parsed.pathname.replace(/^\/+/, "")),
        };
      } catch {
        return { provider: "external", key: raw };
      }
    }
    return { provider: "external", key: raw };
  }

  const cleanKey = raw.replace(/^\/+/, "");
  const fallbackProvider: MediaProvider = normalizedHint
    ? normalizedHint
    : r2Cfg.configured
      ? "r2"
      : "supabase";

  return { provider: fallbackProvider, key: cleanKey };
}

export async function deleteMediaObject(
  provider: string | null | undefined,
  keyOrUrl: string
): Promise<{ deleted: boolean; provider: MediaProvider | "external"; key: string }> {
  if(keyOrUrl.startsWith("/api/media/private/")){
    const {removePrivateMedia}=await import("./private-media");
    return {deleted:await removePrivateMedia(keyOrUrl),provider:"supabase",key:keyOrUrl};
  }
  const target = resolveDeleteTarget(provider, keyOrUrl);
  if (target.provider === "external" || !target.key) {
    return { deleted: false, provider: "external", key: target.key };
  }

  if (target.provider === "r2") {
    const r2 = createR2Client();
    if (!r2) {
      return { deleted: false, provider: "r2", key: target.key };
    }
    await r2.client.send(
      new DeleteObjectCommand({
        Bucket: r2.bucket,
        Key: target.key,
      })
    );
    return { deleted: true, provider: "r2", key: target.key };
  }

  const sb = createSupabaseStorageClient();
  if (!sb) {
    return { deleted: false, provider: "supabase", key: target.key };
  }
  const { error } = await sb.client.storage.from(sb.bucket).remove([target.key]);
  if (error) {
    throw new Error(error.message);
  }
  return { deleted: true, provider: "supabase", key: target.key };
}
