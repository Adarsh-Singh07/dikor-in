"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import type { DraftPhotoItem } from "@/lib/draft-store";
const MAX_UPLOAD_BYTES = 75 * 1024 * 1024; // 75 MB
async function compressImageForUpload(
  file: File,
  maxDimension = 1600,
  quality = 0.85,
): Promise<{ blob: Blob; filename: string; contentType: string }> {
  if (file.type === "image/svg+xml") throw new Error("Choose a photo instead of SVG.");

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        URL.revokeObjectURL(objectUrl);
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (!width || !height) {
          reject(new Error("Invalid image dimensions"));
          return;
        }

        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (outBlob) => {
            if (!outBlob) {
              reject(new Error("Could not compress image"));
              return;
            }
            const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
            resolve({
              blob: outBlob,
              filename: `${baseName}.jpg`,
              contentType: "image/jpeg",
            });
          },
          "image/jpeg",
          quality,
        );
      } catch (e) {
        reject(e);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image. Please upload JPG, PNG, or WebP."));
    };

    img.src = objectUrl;
  });
}

async function uploadPhotoToStorage(file: File): Promise<DraftPhotoItem> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("Image exceeds the 75 MB maximum file size.");
  }

  const prepared = await compressImageForUpload(file);
  const id = `ph_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  // 1) Try direct presigned upload via /api/media/upload-url
  try {
    const presignRes = await fetch("/api/media/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: prepared.filename,
        contentType: prepared.contentType,
        sizeBytes: prepared.blob.size,
        folder: "orders",
      }),
    });

    if (presignRes.status === 401) {
      throw new Error("Please sign in to upload photos online.");
    }

    if (presignRes.ok) {
      const presign = (await presignRes.json()) as {
        uploadUrl?: string;
        publicUrl?: string;
        url?: string;
        key?: string;
        provider?: string;
        method?: string;
        headers?: Record<string, string>;
      };

      const targetUrl = presign.uploadUrl;
      const finalUrl = presign.publicUrl || presign.url;

      if (targetUrl && finalUrl) {
        const putRes = await fetch(targetUrl, {
          method: presign.method || "PUT",
          headers: {
            "Content-Type": prepared.contentType,
            ...(presign.headers || {}),
          },
          body: prepared.blob,
        });

        if (putRes.ok) {
          return {
            id,
            url: finalUrl,
            key: presign.key,
            provider: presign.provider,
            name: prepared.filename,
          };
        }
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("sign in")) {
      throw err;
    }
    // Fall back to direct multipart upload below
  }

  // 2) Fallback to multipart server upload (/api/media/upload)
  try {
    const form = new FormData();
    form.append("file", prepared.blob, prepared.filename);
    form.append("folder", "orders");

    const uploadRes = await fetch("/api/media/upload", {
      method: "POST",
      body: form,
    });

    if (uploadRes.status === 401) {
      throw new Error("Please sign in to upload photos online.");
    }

    if (uploadRes.ok) {
      const uploaded = (await uploadRes.json()) as {
        publicUrl?: string;
        url?: string;
        key?: string;
        provider?: string;
      };
      const finalUrl = uploaded.publicUrl || uploaded.url;
      if (finalUrl) {
        return {
          id,
          url: finalUrl,
          key: uploaded.key,
          provider: uploaded.provider,
          name: prepared.filename,
        };
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("sign in")) {
      throw err;
    }
  }

  throw new Error("Upload failed. Check your connection and retry.");
}

export default function PhotoPicker({
  photos,
  onChange,
  onBusy,
  disabled = false,
  limit = 12,
  guide = "/size-and-photo-guide#photo-guide",
}: {
  photos: DraftPhotoItem[];
  onChange: (items: DraftPhotoItem[]) => void;
  onBusy: (busy: boolean) => void;
  disabled?: boolean;
  limit?: number;
  guide?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const locked = Boolean(progress) || disabled;

  async function add(files: File[]) {
    if (!files.length || locked) return;
    if (photos.length + files.length > limit) {
      setError(`Choose up to ${limit} more photos.`);
      return;
    }
    onBusy(true);
    setError("");
    const next = [...photos];
    const failed: string[] = [];
    try {
      // Process one file at a time to limit peak memory on phones.
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        try {
          next.push(await uploadPhotoToStorage(file));
        } catch (e) {
          failed.push(file.name + " — " + (e instanceof Error ? e.message : "Try again"));
        }
      }
      onChange(next);
      setError(failed.join(" · "));
    } finally {
      setProgress("");
      onBusy(false);
    }
  }
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed">
        Front, left, right and back views help. We’ll ask on WhatsApp if we need more.{" "}
        <Link className="font-semibold text-rosegold-dark underline" href={guide}>
          Photo guide
        </Link>
      </p>
      <input
        type="file"
        hidden
        multiple
        ref={ref}
        accept="image/*"
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files || []);
          e.currentTarget.value = "";
          void add(files);
        }}
      />
      <button
        type="button"
        disabled={locked || photos.length >= limit}
        onClick={() => ref.current?.click()}
        className="flex min-h-14 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-charcoal/40 bg-white py-4 text-sm font-semibold"
      >
        <Upload size={18} />
        <span aria-live="polite">{progress || (photos.length ? "Add photos" : "Choose photos")}</span>
      </button>
      {error && (
        <p role="alert" className="break-words text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {photos.map((p, i) => (
          <div key={p.id} className="w-20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Reference ${i + 1}`} className="h-20 w-20 rounded-md object-cover" />
            <button
              type="button"
              disabled={locked}
              aria-label={`Remove photo ${i + 1}`}
              className="min-h-11 w-full text-xs underline"
              onClick={() => onChange(photos.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
