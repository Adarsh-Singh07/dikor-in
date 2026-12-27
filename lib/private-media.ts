import { createClient } from "@supabase/supabase-js";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { getPgPool } from "./pg";
import { ALLOWED_MEDIA_MIME_TYPES, DEFAULT_MEDIA_BUCKET, MAX_MEDIA_SIZE_BYTES } from "./storage";

const bucket = "dikor-order-media";
const prefix = "/api/media/private/";

function isRealSecret(val?: string | null): boolean {
  const trimmed = (val || "").trim();
  return Boolean(trimmed && !trimmed.startsWith("your_"));
}

function getR2PrivateConfig() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || "";
  const privateBucket =
    process.env.R2_PRIVATE_BUCKET_NAME?.trim() ||
    process.env.R2_BUCKET_NAME?.trim() ||
    DEFAULT_MEDIA_BUCKET;
  const fallbackBucket = process.env.R2_BUCKET_NAME?.trim() || DEFAULT_MEDIA_BUCKET;
  let endpoint = process.env.R2_ENDPOINT_URL?.trim().replace(/\/+$/, "") || "";
  if (endpoint && fallbackBucket && endpoint.endsWith(`/${fallbackBucket}`)) {
    endpoint = endpoint.slice(0, -(`/${fallbackBucket}`).length);
  }
  if (!isRealSecret(endpoint) && isRealSecret(accountId)) {
    endpoint = `https://${accountId}.r2.cloudflarestorage.com`;
  }
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || "";
  if (!isRealSecret(endpoint) || !isRealSecret(accessKeyId) || !isRealSecret(secretAccessKey)) {
    return null;
  }
  const client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return { client, bucket: privateBucket };
}

function hasSupabaseServiceRole() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return isRealSecret(url) && isRealSecret(key);
}

function storage() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!isRealSecret(url) || !isRealSecret(key)) {
    throw new Error("Private Supabase storage not configured");
  }
  return createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } }).storage;
}

async function ensureBucket() {
  const api = storage();
  let info = await api.getBucket(bucket);
  if (!info.data) {
    await api.createBucket(bucket, {
      public: false,
      fileSizeLimit: MAX_MEDIA_SIZE_BYTES,
      allowedMimeTypes: [...ALLOWED_MEDIA_MIME_TYPES],
    });
    info = await api.getBucket(bucket);
  }
  if (!info.data || info.data.public) throw new Error("Private storage unavailable");
  return api.from(bucket);
}

export async function privateUpload(owner: string, mime: string, bytes: number, buffer?: Buffer) {
  const id = randomUUID();
  const key = "references/" + id;
  const url = prefix + id;
  const db = getPgPool();
  if (!db) throw new Error("Database unavailable for media upload");

  const errors: string[] = [];

  // Primary: Cloudflare R2 (10 GB free tier, active in production)
  const r2 = getR2PrivateConfig();
  if (r2) {
    try {
      if (buffer) {
        await r2.client.send(
          new PutObjectCommand({
            Bucket: r2.bucket,
            Key: key,
            Body: buffer,
            ContentType: mime,
          })
        );
        await db.query(
          "insert into dikor_private.media(id,owner_id,provider,object_key,mime,bytes) values($1,$2,'r2',$3,$4,$5)",
          [id, owner, key, mime, bytes]
        );
        return {
          url,
          publicUrl: url,
          key: url,
          provider: "r2" as const,
          contentType: mime,
          sizeBytes: bytes,
        };
      } else {
        const uploadUrl = await getSignedUrl(
          r2.client,
          new PutObjectCommand({
            Bucket: r2.bucket,
            Key: key,
            ContentType: mime,
          }),
          { expiresIn: 300 }
        );
        await db.query(
          "insert into dikor_private.media(id,owner_id,provider,object_key,mime,bytes) values($1,$2,'r2',$3,$4,$5)",
          [id, owner, key, mime, bytes]
        );
        return {
          url,
          publicUrl: url,
          key: url,
          provider: "r2" as const,
          contentType: mime,
          sizeBytes: bytes,
          uploadUrl,
          method: "PUT" as const,
        };
      }
    } catch (e) {
      errors.push(`r2: ${e instanceof Error ? e.message : String(e)}`);
    }
  } else {
    errors.push("r2: not configured");
  }

  // Failover: Supabase private storage (requires SUPABASE_SERVICE_ROLE_KEY)
  if (hasSupabaseServiceRole()) {
    try {
      const target = await ensureBucket();
      const result = buffer
        ? await target.upload(key, buffer, { contentType: mime, upsert: false })
        : await target.createSignedUploadUrl(key, { upsert: false });
      if (result.error || !result.data) {
        throw new Error(result.error?.message || "Could not prepare private upload");
      }
      await db.query(
        "insert into dikor_private.media(id,owner_id,provider,object_key,mime,bytes) values($1,$2,'supabase',$3,$4,$5)",
        [id, owner, key, mime, bytes]
      );
      return {
        url,
        publicUrl: url,
        key: url,
        provider: "supabase" as const,
        contentType: mime,
        sizeBytes: bytes,
        ...("signedUrl" in result.data ? { uploadUrl: result.data.signedUrl, method: "PUT" as const } : {}),
      };
    } catch (e) {
      errors.push(`supabase: ${e instanceof Error ? e.message : String(e)}`);
    }
  } else {
    errors.push("supabase: service role key not configured");
  }

  throw new Error(`All private media providers failed (${errors.join("; ")})`);
}

export async function readPrivateMedia(id: string, viewer: { id: string; role: string }) {
  const media = (await getPgPool()!.query("select * from dikor_private.media where id=$1", [id])).rows[0];
  if (!media || (viewer.role !== "admin" && viewer.id !== media.owner_id)) return null;

  if (media.provider === "r2") {
    const r2 = getR2PrivateConfig();
    if (!r2) return null;
    try {
      const head = await r2.client.send(
        new HeadObjectCommand({ Bucket: r2.bucket, Key: media.object_key })
      );
      if (head.ContentLength !== undefined && Number(head.ContentLength) !== Number(media.bytes)) {
        return null;
      }
      return await getSignedUrl(
        r2.client,
        new GetObjectCommand({ Bucket: r2.bucket, Key: media.object_key }),
        { expiresIn: 90 }
      );
    } catch {
      return null;
    }
  }

  const store = storage().from(bucket);
  const file = await store.info(media.object_key);
  if (!file.data || Number(file.data.size) !== media.bytes || file.data.contentType !== media.mime) return null;
  const result = await store.createSignedUrl(media.object_key, 90);
  return result.data?.signedUrl;
}

export async function removePrivateMedia(url: string) {
  const id = url.slice(prefix.length);
  const pool = getPgPool()!;
  const entry = (
    await pool.query("select object_key, provider from dikor_private.media where id=$1", [id])
  ).rows[0];
  if (!entry) return false;

  if (entry.provider === "r2") {
    const r2 = getR2PrivateConfig();
    if (!r2) throw new Error("R2 storage not configured for removal");
    await r2.client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: entry.object_key }));
    await pool.query("delete from dikor_private.media where id=$1", [id]);
    return true;
  }

  const removed = await storage().from(bucket).remove([entry.object_key]);
  if (removed.error) throw new Error("File removal failed");
  await pool.query("delete from dikor_private.media where id=$1", [id]);
  return true;
}

export async function validatePhotos(urls: string[], owner?: string, existing: string[] = []) {
  const additions = urls.filter((url) => !existing.includes(url));
  if (!additions.length) return true;
  if (!owner || additions.some((url) => !/^\/api\/media\/private\/[0-9a-f-]{36}$/.test(url))) return false;
  const ids = Array.from(new Set(additions.map((url) => url.slice(prefix.length))));
  const rows = await getPgPool()!.query(
    "select id from dikor_private.media where owner_id=$1 and id=any($2::uuid[])",
    [owner, ids]
  );
  return rows.rowCount === ids.length;
}
