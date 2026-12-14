"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth, api } from "@/lib/client";
import { supabase } from "@/lib/supabase";
import { prefetchRazorpayCheckout, startRazorpayCheckout } from "@/lib/razorpay-client";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import { GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { DELIVERY_WINDOW_TEXT, inr, whatsappOrderLink } from "@/lib/catalog";
import { estimateDeliveryByPincode } from "@/lib/pincode";
import {
  clearDraft,
  createEmptyDraftPhotos,
  loadDraft,
  saveDraft,
  type DraftCartItem,
  type DraftPhotoItem,
  type DraftPhotos,
  type RequiredAngleKey,
} from "@/lib/draft-store";
import type { DBProduct, DBProductSize } from "@/lib/db";
import type { OrderItem } from "@/lib/types";

export interface BuilderSummary {
  category: string;
  size: string;
  price: string;
}

type OrderCategory = "Dogs" | "Cats" | "Gifting";
type CategoryFilterTab = "All" | OrderCategory;

interface ConfirmedOrderInfo {
  id: string;
  trackingToken: string;
  title: string;
  totalPrice: number;
  advancePct: number;
  payNow: number;
  requiresPhotos: boolean;
  photoCount: number;
  waSummaryText: string;
}

const MAX_UPLOAD_BYTES = 75 * 1024 * 1024; // 75 MB
const BUILDER_FLAGS_KEY = "dikor_order_builder_flags_v1";

const CATEGORY_TABS: CategoryFilterTab[] = ["All", "Dogs", "Cats", "Gifting"];

const FALLBACK_PRODUCTS: DBProduct[] = [
  {
    id: "prod_dogs",
    title: "Custom Dog Miniature",
    category: "Dogs",
    tagline: "PLA 3D print + hand-painted, free name included",
    description:
      "Hand-painted dog keepsake crafted from 4 clear phone photos. Base sold separately under Gifting.",
    imageUrl: "/images/hero-dog.webp",
    basePrice: 2600,
    advancePct: 75,
    isActive: true,
    sizes: [
      { id: "dog-5", label: "5-inch · Custom Dog Miniature", price: 2600, popular: true },
      { id: "dog-6", label: "6-inch · Collector Dog Miniature", price: 3300 },
    ],
    craftingDays: 8,
    shippingDays: 6,
  },
  {
    id: "prod_cats",
    title: "Custom Cat Miniature",
    category: "Cats",
    tagline: "PLA 3D print + hand-painted, free name included",
    description:
      "Lifelike feline keepsake sculpted to match coat patterns and ear tilt. Base sold separately under Gifting.",
    imageUrl: "/images/cat-figurine-card.jpg",
    basePrice: 2600,
    advancePct: 75,
    isActive: true,
    sizes: [
      { id: "cat-5", label: "5-inch · Custom Cat Miniature", price: 2600, popular: true },
      { id: "cat-6", label: "6-inch · Collector Cat Miniature", price: 3300 },
    ],
    craftingDays: 8,
    shippingDays: 6,
  },
  {
    id: "prod_gifting",
    title: "Custom Gifting",
    category: "Gifting",
    tagline: "Personalised 3D gifts quoted on WhatsApp",
    description: "Custom sculptural gifts, personalised 3D name pieces, and keepsake trays.",
    imageUrl: "/images/decor.webp",
    basePrice: 0,
    advancePct: 75,
    isActive: true,
    sizes: [],
    craftingDays: 8,
    shippingDays: 6,
  },
  {
    id: "prod_base",
    title: "Display Base Pedestal (Add-on)",
    category: "Gifting",
    tagline: "Optional standalone pedestal for pet miniatures, quoted on WhatsApp",
    description: "Standalone display base pedestal sized for 5-inch or 6-inch DIKOR miniatures.",
    imageUrl: "/images/hero-dog.webp",
    basePrice: 0,
    advancePct: 75,
    isActive: true,
    sizes: [],
    craftingDays: 8,
    shippingDays: 6,
  },
];

function normalizeOrderCategory(raw: string): OrderCategory {
  const lower = (raw || "").trim().toLowerCase();
  if (lower === "dogs" || lower === "dog") return "Dogs";
  if (lower === "cats" || lower === "cat") return "Cats";
  return "Gifting";
}

function normalizeProduct(raw: DBProduct): DBProduct {
  const cat = normalizeOrderCategory(raw.category);
  const fallbackImg =
    cat === "Dogs"
      ? "/images/hero-dog.webp"
      : cat === "Cats"
        ? "/images/cat-figurine-card.jpg"
        : "/images/decor.webp";
  const rawAdv = Number(raw.advancePct);
  return {
    ...raw,
    category: cat,
    tagline: raw.tagline || "",
    description: raw.description || "",
    imageUrl: raw.imageUrl || fallbackImg,
    basePrice: Math.max(0, Math.round(Number(raw.basePrice) || 0)),
    advancePct: Number.isFinite(rawAdv) && rawAdv >= 10 && rawAdv <= 100 ? Math.round(rawAdv) : 75,
    isActive: raw.isActive !== false,
    sizes: Array.isArray(raw.sizes) ? raw.sizes : [],
    craftingDays: Number(raw.craftingDays) || 8,
    shippingDays: Number(raw.shippingDays) || 6,
  };
}

function resolveSizePrice(product: DBProduct, size: DBProductSize | null): number {
  if (size && typeof size.price === "number" && size.price > 0) {
    return Math.round(size.price);
  }
  if (product.basePrice > 0) {
    return Math.round(product.basePrice);
  }
  return 0;
}

function getDefaultSizeForProduct(product: DBProduct): DBProductSize | null {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  if (sizes.length === 0) return null;
  return sizes.find((s) => s.popular) || sizes[0];
}

function getProductCardPriceSummary(product: DBProduct): {
  priced: boolean;
  priceText: string;
  sizeMeta: string;
} {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const pricedValues = sizes
    .map((s) => (typeof s.price === "number" && s.price > 0 ? Math.round(s.price) : 0))
    .filter((p) => p > 0);

  if (pricedValues.length > 0) {
    const min = Math.min(...pricedValues);
    const max = Math.max(...pricedValues);
    return {
      priced: true,
      priceText: min === max ? inr(min) : `${inr(min)} - ${inr(max)}`,
      sizeMeta: `${sizes.length} ${sizes.length === 1 ? "size" : "sizes"}`,
    };
  }

  if (product.basePrice > 0) {
    return {
      priced: true,
      priceText: inr(Math.round(product.basePrice)),
      sizeMeta: sizes.length > 0 ? `${sizes.length} ${sizes.length === 1 ? "size" : "sizes"}` : "Fixed price",
    };
  }

  return {
    priced: false,
    priceText: "Quote on WhatsApp",
    sizeMeta:
      sizes.length > 0 ? `${sizes.length} custom ${sizes.length === 1 ? "option" : "options"}` : "Custom quote",
  };
}

function makeCartItemId(): string {
  return `ci_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A11.99 11.99 0 0 0 1.28 6.62l4 3.09C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

function InlineAuthPanel({
  idPrefix,
  otpEmail,
  onChangeOtpEmail,
  otpCode,
  onChangeOtpCode,
  otpSent,
  onResetOtp,
  otpBusy,
  googleBusy,
  otpMessage,
  otpError,
  verifyLabel,
  onGoogleSignIn,
  onRequestOtp,
  onVerifyOtp,
}: {
  idPrefix: string;
  otpEmail: string;
  onChangeOtpEmail: (value: string) => void;
  otpCode: string;
  onChangeOtpCode: (value: string) => void;
  otpSent: boolean;
  onResetOtp: () => void;
  otpBusy: boolean;
  googleBusy: boolean;
  otpMessage: string;
  otpError: string;
  verifyLabel: string;
  onGoogleSignIn: () => void;
  onRequestOtp: () => void;
  onVerifyOtp: () => void;
}) {
  return (
    <div className="space-y-3">
      {otpError && (
        <p
          role="alert"
          className="rounded-sm border-l-2 border-[#7D2B33] bg-[#FAEEEE] px-3 py-2 text-xs text-[#7D2B33]"
        >
          {otpError}
        </p>
      )}
      {otpMessage && (
        <p
          role="status"
          className="rounded-sm border-l-2 border-[#1D4E32] bg-[#EFF5F0] px-3 py-2 text-xs text-[#1D4E32]"
        >
          {otpMessage}
        </p>
      )}

      <button
        type="button"
        disabled={googleBusy || otpBusy}
        onClick={onGoogleSignIn}
        className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-sm border border-[#1C1917]/20 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <GoogleGlyph />
        <span>{googleBusy ? "Connecting to Google..." : "Continue with Google"}</span>
      </button>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-[#1C1917]/15" aria-hidden="true" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#57534E]">
          or email OTP
        </span>
        <span className="h-px flex-1 bg-[#1C1917]/15" aria-hidden="true" />
      </div>

      {!otpSent ? (
        <div className="flex flex-col gap-2.5">
          <label htmlFor={`${idPrefix}-otp-email`} className="sr-only">
            Email address for 6-digit verification code
          </label>
          <input
            id={`${idPrefix}-otp-email`}
            type="email"
            autoComplete="email"
            value={otpEmail}
            onChange={(e) => onChangeOtpEmail(e.target.value)}
            placeholder="Enter email for 6-digit OTP"
            className="min-h-[44px] w-full min-w-0 rounded-sm border border-[#1C1917]/20 bg-white px-3.5 text-sm text-[#1C1917] placeholder:text-[#57534E]/75 focus:border-[#1C1917] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          />
          <button
            type="button"
            disabled={otpBusy || googleBusy}
            onClick={onRequestOtp}
            className="min-h-[44px] w-full cursor-pointer rounded-sm bg-[#1C1917] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#FAF5EC] transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {otpBusy ? "Sending..." : "Send Email OTP"}
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <label htmlFor={`${idPrefix}-otp-code`} className="sr-only">
            6-digit email verification code
          </label>
          <input
            id={`${idPrefix}-otp-code`}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otpCode}
            onChange={(e) => onChangeOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="Enter 6-digit OTP"
            className="min-h-[44px] w-full min-w-0 rounded-sm border border-[#1C1917]/20 bg-white px-3.5 text-sm tracking-widest text-[#1C1917] placeholder:text-[#57534E]/75 focus:border-[#1C1917] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              disabled={otpBusy || googleBusy}
              onClick={onVerifyOtp}
              className="min-h-[44px] flex-1 cursor-pointer rounded-sm bg-[#1C1917] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#FAF5EC] transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {otpBusy ? "Verifying..." : verifyLabel}
            </button>
            <button
              type="button"
              disabled={otpBusy || googleBusy}
              onClick={onResetOtp}
              className="min-h-[44px] cursor-pointer rounded-sm border border-[#1C1917]/15 bg-white px-3 text-xs font-semibold text-[#57534E] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              Change email
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const REQUIRED_SLOTS: {
  key: RequiredAngleKey;
  title: string;
  subtitle: string;
  badge: string;
}[] = [
  {
    key: "front",
    title: "1. Main Photo: Eye-Level Front",
    subtitle: "Clear straight-on face shot. Kept as primary recognition image.",
    badge: "Required",
  },
  {
    key: "leftSide",
    title: "2. Left Side Profile",
    subtitle: "Full body from the left showing ear set and stance.",
    badge: "Required",
  },
  {
    key: "rightSide",
    title: "3. Right Side Profile",
    subtitle: "Full body from the right showing coat markings.",
    badge: "Required",
  },
  {
    key: "tail",
    title: "4. Tail View",
    subtitle: "Back angle showing tail curl, length, and rear pattern.",
    badge: "Required",
  },
];

const STEP_META = [
  { label: "Product", Icon: Layers },
  { label: "Customise", Icon: Ruler },
  { label: "Photos", Icon: Camera },
  { label: "Details", Icon: FileText },
  { label: "Checkout", Icon: ShieldCheck },
];

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(blob);
  });
}

async function compressImageForUpload(
  file: File,
  maxDimension = 1600,
  quality = 0.85
): Promise<{ blob: Blob; filename: string; contentType: string; dataUrl: string }> {
  if (file.type === "image/svg+xml" || typeof document === "undefined") {
    const dataUrl = await blobToDataUrl(file);
    return {
      blob: file,
      filename: file.name || "photo.jpg",
      contentType: file.type || "image/jpeg",
      dataUrl,
    };
  }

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
          async (outBlob) => {
            if (!outBlob) {
              reject(new Error("Could not compress image"));
              return;
            }
            const dataUrl = await blobToDataUrl(outBlob);
            const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
            resolve({
              blob: outBlob,
              filename: `${baseName}.jpg`,
              contentType: "image/jpeg",
              dataUrl,
            });
          },
          "image/jpeg",
          quality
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
    // Fall back to IndexedDB local draft storage below
  }

  // 3) Offline / unconfigured storage fallback (stored in IndexedDB via draft-store)
  return {
    id,
    url: prepared.dataUrl,
    name: prepared.filename,
    localBlobId: `blob_${id}`,
  };
}

function AngleSlotCard({
  title,
  subtitle,
  badge,
  item,
  uploading,
  onSelectFile,
  onRemove,
}: {
  title: string;
  subtitle: string;
  badge: string;
  item: DraftPhotoItem | null;
  uploading: boolean;
  onSelectFile: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex h-full flex-col justify-between rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2]/60 p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-[#1C1917]">{title}</p>
          <span
            className={`shrink-0 rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              item
                ? "border-[#1D4E32]/30 bg-[#EFF5F0] text-[#1D4E32]"
                : "border-[#B76E79]/35 bg-[#F7E8E4] text-[#934F5B]"
            }`}
          >
            {item ? "Added" : badge}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">{subtitle}</p>
      </div>

      <div className="mt-3">
        {item ? (
          <div className="space-y-2.5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={title}
                width={400}
                height={300}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#1C1917]/20 bg-white px-3 text-xs font-semibold text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Replace
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={onRemove}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-3 text-xs font-semibold text-[#7D2B33] transition hover:border-[#7D2B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="flex min-h-[124px] w-full cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed border-[#9E7B34]/60 bg-white/85 p-4 text-center transition hover:border-[#B76E79] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Camera className="h-6 w-6 text-[#57534E]" aria-hidden="true" />
            <span className="mt-2 text-xs font-bold uppercase tracking-wider text-[#1C1917]">
              {uploading ? "Uploading photo..." : "Tap to upload photo"}
            </span>
            <span className="mt-0.5 text-[11px] text-[#57534E]">JPG, PNG, WebP up to 75 MB</span>
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) onSelectFile(f);
          }}
        />
      </div>
    </div>
  );
}

export default function OrderBuilder({
  onConfig,
  compact = false,
}: {
  onConfig?: (s: BuilderSummary) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const { me, loading, refresh } = useAuth();

  const [hydrated, setHydrated] = useState(false);
  const [restoredFromDraft, setRestoredFromDraft] = useState(false);

  // Live Admin Catalog state
  const [products, setProducts] = useState<DBProduct[]>(FALLBACK_PRODUCTS);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [categoryTab, setCategoryTab] = useState<CategoryFilterTab>("All");

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState<OrderCategory>("Dogs");
  const [productId, setProductId] = useState("prod_dogs");
  const [sizeId, setSizeId] = useState("dog-5");
  const [quantity, setQuantity] = useState(1);
  const [cartItems, setCartItems] = useState<DraftCartItem[]>([]);
  const [composerEngaged, setComposerEngaged] = useState(false);
  const [highlightCart, setHighlightCart] = useState(false);
  const [cartNotice, setCartNotice] = useState("");

  const [customerAdvancePct, setCustomerAdvancePct] = useState(75);
  const [advanceTouched, setAdvanceTouched] = useState(false);

  const [photos, setPhotos] = useState<DraftPhotos>(() => createEmptyDraftPhotos());
  const [uploadingSlots, setUploadingSlots] = useState<Record<string, boolean>>({});
  const [skipPhotosForNow, setSkipPhotosForNow] = useState(false);
  const [whatsappGuestMode, setWhatsappGuestMode] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState("");

  const [name, setName] = useState("");
  const [tagText, setTagText] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [notes, setNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmed, setOrderConfirmed] = useState<ConfirmedOrderInfo | null>(null);

  // Inline Email OTP + Google sign-in state for Step 3 & Step 5
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");

  const extraInputRef = useRef<HTMLInputElement>(null);
  const cartPanelRef = useRef<HTMLDivElement>(null);
  const userPickedProductRef = useRef(false);
  const urlRequestedCategoryRef = useRef<OrderCategory | null>(null);
  const urlRequestedProductRef = useRef<string | null>(null);

  const fetchLiveProducts = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Could not load studio catalog (${res.status})`);
      }
      const data = (await res.json().catch(() => ({}))) as { products?: DBProduct[] };
      const list = Array.isArray(data.products)
        ? data.products.filter((p) => p && p.isActive !== false).map(normalizeProduct)
        : [];
      if (list.length > 0) {
        setProducts(list);
      }
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : "Using fallback studio catalog while offline."
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveProducts();
  }, [fetchLiveProducts]);

  // Hydrate from URL params and saved draft
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const params = new URLSearchParams(window.location.search);
      const urlCat = params.get("category");
      const urlProd = params.get("product");
      const urlStep = Number(params.get("step"));
      const isResume = params.get("resume") === "1";
      const isViewCart = params.get("view") === "cart" || window.location.hash === "#cart";

      if (isViewCart) {
        setHighlightCart(true);
      }

      const draft = await loadDraft();
      if (cancelled) return;

      let restoredFlags: {
        skipPhotosForNow?: boolean;
        whatsappGuestMode?: boolean;
        acceptedTerms?: boolean;
      } | null = null;
      try {
        const rawFlags = window.localStorage.getItem(BUILDER_FLAGS_KEY);
        if (rawFlags) restoredFlags = JSON.parse(rawFlags);
      } catch {
        restoredFlags = null;
      }

      if (draft && (isResume || (!urlCat && !urlProd))) {
        setCategory(draft.category);
        setProductId(draft.productId || "");
        setSizeId(draft.sizeId);
        setPhotos(draft.photos);
        setCartItems(Array.isArray(draft.cartItems) ? draft.cartItems : []);
        setCustomerAdvancePct(draft.customerAdvancePct || 75);
        if (draft.customerAdvancePct && draft.customerAdvancePct !== 75) {
          setAdvanceTouched(true);
        }
        setName(draft.name);
        setTagText(draft.tagText);
        setOwnerName(draft.ownerName);
        setOwnerEmail(draft.ownerEmail);
        setOwnerPhone(draft.ownerPhone);
        setCity(draft.city);
        setPincode(draft.pincode);
        setNotes(draft.notes);

        const nextStep =
          Number.isFinite(urlStep) && urlStep >= 1 && urlStep <= 5
            ? urlStep
            : draft.step >= 1 && draft.step <= 5
              ? draft.step
              : isResume
                ? 3
                : 1;
        setStep(nextStep);
        setOtpEmail(draft.ownerEmail || "");
        if (
          Array.isArray(draft.cartItems) &&
          draft.cartItems.length > 0 &&
          (nextStep === 2 || Boolean(draft.name || draft.tagText || draft.notes))
        ) {
          setComposerEngaged(true);
        }
        if (restoredFlags) {
          setSkipPhotosForNow(Boolean(restoredFlags.skipPhotosForNow));
          setWhatsappGuestMode(Boolean(restoredFlags.whatsappGuestMode));
          setAcceptedTerms(Boolean(restoredFlags.acceptedTerms));
        }
        if (
          isResume ||
          draft.cartItems.length > 0 ||
          draft.name ||
          draft.photos.front ||
          draft.photos.leftSide ||
          draft.photos.rightSide ||
          draft.photos.tail ||
          draft.photos.extras.length > 0
        ) {
          setRestoredFromDraft(true);
        }
      } else {
        if (draft && Array.isArray(draft.cartItems) && draft.cartItems.length > 0) {
          setCartItems(draft.cartItems);
          setPhotos(draft.photos);
          setOwnerName(draft.ownerName);
          setOwnerEmail(draft.ownerEmail);
          setOwnerPhone(draft.ownerPhone);
          setCity(draft.city);
          setPincode(draft.pincode);
        }

        if (urlProd) {
          urlRequestedProductRef.current = urlProd;
          setProductId(urlProd);
        } else if (urlCat === "Dogs" || urlCat === "Cats" || urlCat === "Gifting") {
          urlRequestedCategoryRef.current = urlCat;
          setCategory(urlCat);
          setCategoryTab(urlCat);
          const match = FALLBACK_PRODUCTS.find((p) => p.category === urlCat);
          if (match) {
            setProductId(match.id);
            const defSz = getDefaultSizeForProduct(match);
            setSizeId(defSz ? defSz.id : "");
          }
        }

        if (Number.isFinite(urlStep) && urlStep >= 1 && urlStep <= 5) {
          setStep(urlStep);
        }
      }

      setHydrated(true);

      if (isViewCart) {
        window.setTimeout(() => {
          cartPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 120);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Reconcile selected productId & sizeId whenever live products arrive
  useEffect(() => {
    if (products.length === 0) return;

    if (urlRequestedProductRef.current && !userPickedProductRef.current) {
      const target = products.find((p) => p.id === urlRequestedProductRef.current);
      if (target) {
        setProductId(target.id);
        setCategory(normalizeOrderCategory(target.category));
        setCategoryTab(normalizeOrderCategory(target.category));
        const defSz = getDefaultSizeForProduct(target);
        setSizeId((prev) =>
          target.sizes.some((s) => s.id === prev) ? prev : defSz ? defSz.id : ""
        );
        urlRequestedProductRef.current = null;
        return;
      }
    }

    if (urlRequestedCategoryRef.current && !userPickedProductRef.current) {
      const catTarget = products.find(
        (p) => normalizeOrderCategory(p.category) === urlRequestedCategoryRef.current
      );
      if (catTarget) {
        setProductId(catTarget.id);
        setCategory(normalizeOrderCategory(catTarget.category));
        const defSz = getDefaultSizeForProduct(catTarget);
        setSizeId((prev) =>
          catTarget.sizes.some((s) => s.id === prev) ? prev : defSz ? defSz.id : ""
        );
        urlRequestedCategoryRef.current = null;
        return;
      }
    }

    const existing = products.find((p) => p.id === productId);
    if (existing) {
      const sizes = Array.isArray(existing.sizes) ? existing.sizes : [];
      if (sizes.length > 0 && !sizes.some((s) => s.id === sizeId)) {
        const defSz = getDefaultSizeForProduct(existing);
        if (defSz) setSizeId(defSz.id);
      } else if (sizes.length === 0 && sizeId !== "") {
        setSizeId("");
      }
      return;
    }

    const byCat = products.find((p) => normalizeOrderCategory(p.category) === category) || products[0];
    if (byCat) {
      setProductId(byCat.id);
      setCategory(normalizeOrderCategory(byCat.category));
      const defSz = getDefaultSizeForProduct(byCat);
      setSizeId(defSz ? defSz.id : "");
    }
  }, [products, productId, sizeId, category]);

  // Pre-fill owner details from logged-in `me` (without clobbering user-entered values)
  useEffect(() => {
    if (!hydrated || !me) return;
    setOwnerName((prev) => prev || me.name || "");
    setOwnerEmail((prev) => prev || me.email || "");
    setOwnerPhone((prev) => prev || me.phone || "");
    setCity((prev) => prev || me.city || "");
    setPincode((prev) => prev || me.pincode || "");
  }, [hydrated, me]);

  // Keep OTP email aligned with ownerEmail until edited
  useEffect(() => {
    if (ownerEmail && !otpEmail) {
      setOtpEmail(ownerEmail);
    }
  }, [ownerEmail, otpEmail]);

  const selectedProduct = useMemo(() => {
    return (
      products.find((p) => p.id === productId) ||
      products.find((p) => normalizeOrderCategory(p.category) === category) ||
      products[0] ||
      FALLBACK_PRODUCTS[0]
    );
  }, [products, productId, category]);

  const selectedProductCategory = useMemo(
    () => normalizeOrderCategory(selectedProduct.category),
    [selectedProduct]
  );

  const selectedProductSizes = useMemo(
    () => (Array.isArray(selectedProduct.sizes) ? selectedProduct.sizes : []),
    [selectedProduct]
  );

  const selectedSize = useMemo(() => {
    if (selectedProductSizes.length === 0) return null;
    return (
      selectedProductSizes.find((s) => s.id === sizeId) ||
      getDefaultSizeForProduct(selectedProduct)
    );
  }, [selectedProduct, selectedProductSizes, sizeId]);

  const currentUnitPrice = useMemo(
    () => resolveSizePrice(selectedProduct, selectedSize),
    [selectedProduct, selectedSize]
  );

  const currentSizeLabel = useMemo(() => {
    if (selectedSize) return selectedSize.label;
    return currentUnitPrice > 0 ? "Standard Edition" : "Custom Quote";
  }, [selectedSize, currentUnitPrice]);

  const buildCurrentCartItem = useCallback((): DraftCartItem => {
    return {
      id: makeCartItemId(),
      productId: selectedProduct.id,
      title: selectedProduct.title,
      category: selectedProductCategory,
      sizeId: selectedSize?.id || "",
      sizeLabel: currentSizeLabel,
      quantity: Math.max(1, Math.min(10, Math.round(quantity) || 1)),
      unitPrice: currentUnitPrice,
      advancePct: selectedProduct.advancePct || 75,
      subjectName: name.trim(),
      tagText: tagText.trim(),
      notes: notes.trim(),
      imageUrl: selectedProduct.imageUrl,
    };
  }, [
    selectedProduct,
    selectedProductCategory,
    selectedSize,
    currentSizeLabel,
    quantity,
    currentUnitPrice,
    name,
    tagText,
    notes,
  ]);

  // Effective items for order summary, photo checks, pricing, and submission
  const effectiveItems = useMemo<DraftCartItem[]>(() => {
    if (cartItems.length > 0) return cartItems;
    return [buildCurrentCartItem()];
  }, [cartItems, buildCurrentCartItem]);

  const requiresPetPhotos = useMemo(
    () => effectiveItems.some((it) => it.category === "Dogs" || it.category === "Cats"),
    [effectiveItems]
  );

  // Reconcile WhatsApp guest mode when signed in
  useEffect(() => {
    if (!me) return;
    if (whatsappGuestMode) {
      setWhatsappGuestMode(false);
      if (
        requiresPetPhotos &&
        step >= 4 &&
        !(photos.front && photos.leftSide && photos.rightSide && photos.tail)
      ) {
        setSkipPhotosForNow(true);
      }
    }
  }, [me, whatsappGuestMode, requiresPetPhotos, step, photos]);

  // Cart & pricing calculations
  const totalCartUnits = useMemo(
    () => cartItems.reduce((sum, it) => sum + Math.max(1, it.quantity || 1), 0),
    [cartItems]
  );

  const effectiveTotalUnits = useMemo(
    () => effectiveItems.reduce((sum, it) => sum + Math.max(1, it.quantity || 1), 0),
    [effectiveItems]
  );

  const totalPrice = useMemo(
    () =>
      effectiveItems.reduce(
        (sum, it) => sum + Math.max(0, Number(it.unitPrice) || 0) * Math.max(1, Number(it.quantity) || 1),
        0
      ),
    [effectiveItems]
  );

  const hasQuoteOnlyItems = useMemo(
    () => effectiveItems.some((it) => (Number(it.unitPrice) || 0) <= 0),
    [effectiveItems]
  );

  // Advance % bounds (floored at 70, capped at 100)
  const minAdv = useMemo(() => {
    const priced = effectiveItems.filter((it) => it.unitPrice > 0);
    const pool = priced.length > 0 ? priced : effectiveItems;
    if (pool.length === 0) return 75;
    const maxProductAdv = Math.max(...pool.map((it) => Number(it.advancePct) || 75));
    return Math.max(70, Math.min(100, Math.round(maxProductAdv)));
  }, [effectiveItems]);

  const chosenAdvancePct = useMemo(() => {
    if (minAdv >= 100) return 100;
    const base = advanceTouched ? customerAdvancePct : minAdv;
    return Math.max(minAdv, Math.min(100, Math.round(base)));
  }, [minAdv, advanceTouched, customerAdvancePct]);

  const payNow = useMemo(
    () => (totalPrice > 0 ? Math.round((totalPrice * chosenAdvancePct) / 100) : 0),
    [totalPrice, chosenAdvancePct]
  );

  const payRemaining = useMemo(
    () => (totalPrice > 0 ? Math.max(0, totalPrice - payNow) : 0),
    [totalPrice, payNow]
  );

  const deliveryEta = useMemo(() => estimateDeliveryByPincode(pincode), [pincode]);

  // Persist draft automatically
  const persistCurrentDraft = useCallback(async () => {
    if (!hydrated || orderConfirmed) return;
    try {
      window.localStorage.setItem(
        BUILDER_FLAGS_KEY,
        JSON.stringify({ skipPhotosForNow, whatsappGuestMode, acceptedTerms })
      );
    } catch {
      // ignore storage errors
    }
    await saveDraft({
      category,
      productId,
      sizeId,
      photos,
      cartItems,
      customerAdvancePct: chosenAdvancePct,
      name,
      tagText,
      ownerName,
      ownerEmail,
      ownerPhone,
      city,
      pincode,
      notes,
      step,
    });
  }, [
    hydrated,
    orderConfirmed,
    skipPhotosForNow,
    whatsappGuestMode,
    acceptedTerms,
    category,
    productId,
    sizeId,
    photos,
    cartItems,
    chosenAdvancePct,
    name,
    tagText,
    ownerName,
    ownerEmail,
    ownerPhone,
    city,
    pincode,
    notes,
    step,
  ]);

  useEffect(() => {
    void persistCurrentDraft();
  }, [persistCurrentDraft]);

  // Preload Razorpay checkout script as soon as customer enters Step 5
  useEffect(() => {
    if (step === 5) {
      prefetchRazorpayCheckout();
    }
  }, [step]);

  // Ordered photos list: main front photo first (index 0) for 30-day retention keep-first rule
  const allOrderedPhotos = useMemo(() => {
    const list: DraftPhotoItem[] = [];
    if (photos.front) list.push(photos.front);
    if (photos.leftSide) list.push(photos.leftSide);
    if (photos.rightSide) list.push(photos.rightSide);
    if (photos.tail) list.push(photos.tail);
    for (const extra of photos.extras) {
      if (extra) list.push(extra);
    }
    return list;
  }, [photos]);

  const missingRequiredSlots = useMemo(() => {
    if (!requiresPetPhotos) return [];
    return REQUIRED_SLOTS.filter((s) => !photos[s.key]).map((s) => s.title);
  }, [requiresPetPhotos, photos]);

  const isAnyUploading = useMemo(
    () => Object.values(uploadingSlots).some(Boolean),
    [uploadingSlots]
  );

  const filteredProducts = useMemo(() => {
    if (categoryTab === "All") return products;
    return products.filter((p) => normalizeOrderCategory(p.category) === categoryTab);
  }, [products, categoryTab]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilterTab, number> = {
      All: products.length,
      Dogs: 0,
      Cats: 0,
      Gifting: 0,
    };
    for (const p of products) {
      const cat = normalizeOrderCategory(p.category);
      counts[cat] += 1;
    }
    return counts;
  }, [products]);

  const pushConfig = (c: string, s: string, p: string) =>
    onConfig?.({ category: c, size: s, price: p });

  const handleSelectProduct = (prod: DBProduct) => {
    userPickedProductRef.current = true;
    const normCat = normalizeOrderCategory(prod.category);
    const defSz = getDefaultSizeForProduct(prod);
    const resolvedPrice = resolveSizePrice(prod, defSz);
    setProductId(prod.id);
    setCategory(normCat);
    setSizeId(defSz ? defSz.id : "");
    setComposerEngaged(true);
    setError("");
    pushConfig(
      normCat,
      defSz ? defSz.label : prod.title,
      resolvedPrice > 0 ? inr(resolvedPrice) : "Quote on WhatsApp"
    );
  };

  const handleGuideLinkClick = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    void persistCurrentDraft().finally(() => {
      router.push(href);
    });
  };

  const handleAddToCartAndPickAnother = () => {
    const item = buildCurrentCartItem();
    setCartItems((prev) => [...prev, item]);
    setName("");
    setTagText("");
    setQuantity(1);
    setNotes("");
    setComposerEngaged(false);
    setCartNotice(`Added "${item.title}" (${item.sizeLabel}) to your cart.`);
    setError("");
    setStep(1);
  };

  const handleContinueFromStep2 = () => {
    setError("");
    if (cartItems.length > 0 && composerEngaged) {
      const item = buildCurrentCartItem();
      setCartItems((prev) => [...prev, item]);
      setName("");
      setTagText("");
      setQuantity(1);
      setNotes("");
      setComposerEngaged(false);
      setCartNotice(`Added "${item.title}" (${item.sizeLabel}) to your cart.`);
    }
    setStep(3);
  };

  const handleSkipAddAndContinueWithCart = () => {
    setError("");
    setComposerEngaged(false);
    setStep(3);
  };

  const handleCartQtyDelta = (cartId: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((it) =>
        it.id === cartId
          ? { ...it, quantity: Math.max(1, Math.min(10, (it.quantity || 1) + delta)) }
          : it
      )
    );
  };

  const handleRemoveCartItem = (cartId: string) => {
    setCartItems((prev) => {
      const next = prev.filter((it) => it.id !== cartId);
      if (next.length === 0 && step >= 3 && !composerEngaged && !name.trim()) {
        setStep(1);
      }
      return next;
    });
  };

  const handleSlotUpload = async (slotKey: RequiredAngleKey, file: File) => {
    setError("");
    setUploadingSlots((prev) => ({ ...prev, [slotKey]: true }));
    try {
      const item = await uploadPhotoToStorage(file);
      setPhotos((prev) => ({ ...prev, [slotKey]: item }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not upload photo";
      setError(msg);
      if (msg.toLowerCase().includes("sign in")) refresh();
    } finally {
      setUploadingSlots((prev) => ({ ...prev, [slotKey]: false }));
    }
  };

  const handleExtraUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    const remainingSlots = Math.max(0, 4 - photos.extras.length);
    const list = Array.from(files).slice(0, remainingSlots);
    if (list.length === 0) {
      setError("Maximum 4 additional photos allowed.");
      return;
    }

    setUploadingSlots((prev) => ({ ...prev, extras: true }));
    try {
      const uploaded = await Promise.all(list.map((f) => uploadPhotoToStorage(f)));
      setPhotos((prev) => ({
        ...prev,
        extras: [...prev.extras, ...uploaded].slice(0, 4),
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not upload extra photos";
      setError(msg);
      if (msg.toLowerCase().includes("sign in")) refresh();
    } finally {
      setUploadingSlots((prev) => ({ ...prev, extras: false }));
    }
  };

  const handleResetDraft = async () => {
    await clearDraft();
    try {
      window.localStorage.removeItem(BUILDER_FLAGS_KEY);
    } catch {
      // ignore
    }
    const firstProd = products[0] || FALLBACK_PRODUCTS[0];
    const defSz = getDefaultSizeForProduct(firstProd);
    setCategoryTab("All");
    setCategory(normalizeOrderCategory(firstProd.category));
    setProductId(firstProd.id);
    setSizeId(defSz ? defSz.id : "");
    setQuantity(1);
    setCartItems([]);
    setComposerEngaged(false);
    setCartNotice("");
    setCustomerAdvancePct(75);
    setAdvanceTouched(false);
    setPhotos(createEmptyDraftPhotos());
    setSkipPhotosForNow(false);
    setWhatsappGuestMode(false);
    setAcceptedTerms(false);
    setTermsError("");
    setName("");
    setTagText("");
    setOwnerPhone(me?.phone || "");
    setCity(me?.city || "");
    setPincode(me?.pincode || "");
    setNotes("");
    setStep(1);
    setRestoredFromDraft(false);
    setError("");
  };

  const buildItemsSummaryLines = (items: DraftCartItem[]) => {
    return items.map((it, idx) => {
      const lineTotal = it.unitPrice > 0 ? inr(it.unitPrice * it.quantity) : "Quote on WhatsApp";
      const extras = [
        it.subjectName ? `Subject: ${it.subjectName}` : null,
        it.tagText ? `Personalised name: "${it.tagText}"` : null,
        it.notes ? `Notes: ${it.notes}` : null,
      ]
        .filter(Boolean)
        .join(" | ");
      return `${idx + 1}. ${it.title} (${it.category}) - ${it.sizeLabel} x ${it.quantity} = ${lineTotal}${
        extras ? ` [${extras}]` : ""
      }`;
    });
  };

  const waSummary = () => {
    const locationLine = [city.trim(), pincode.trim()].filter(Boolean).join(" - ");
    const photoLine = !requiresPetPhotos
      ? allOrderedPhotos.length > 0
        ? `- Reference sketches uploaded: ${allOrderedPhotos.length}`
        : "- Reference sketches: Optional / sharing on WhatsApp if needed"
      : allOrderedPhotos.length > 0
        ? `- Photos uploaded online: ${allOrderedPhotos.length}`
        : skipPhotosForNow
          ? "- Photos: Uploading in order dashboard after advance"
          : "- Photos: Sharing 4 pet photos directly in this WhatsApp chat";

    const lines = [
      "Hi DIKOR! I would like to place an order:",
      ...buildItemsSummaryLines(effectiveItems),
      totalPrice > 0
        ? chosenAdvancePct === 100
          ? `- Total: ${inr(totalPrice)} (100% Full Payment upfront)`
          : `- Total: ${inr(totalPrice)} (${chosenAdvancePct}% = ${inr(payNow)} upfront, ${inr(payRemaining)} after 360-degree video approval)`
        : "- Price: Please confirm custom gifting / display base quote on WhatsApp",
      hasQuoteOnlyItems && totalPrice > 0
        ? "- Note: Includes custom-quoted item(s) to confirm on WhatsApp"
        : null,
      ownerName ? `- Customer: ${ownerName}` : null,
      ownerPhone ? `- Phone: ${ownerPhone}` : null,
      locationLine ? `- Delivery city & PIN: ${locationLine}` : null,
      photoLine,
    ].filter(Boolean);
    return lines.join("\n");
  };

  const waDisplayBaseSummary = () =>
    [
      "Hi DIKOR! I would like a quote for a standalone Display Base pedestal (sold separately under Gifting).",
      selectedSize ? `- For scale: ${selectedSize.label}` : null,
      name ? `- Pet name: ${name}` : null,
      tagText ? `- Personalised name text: ${tagText}` : null,
      pincode ? `- Delivery PIN: ${pincode}` : null,
    ]
      .filter(Boolean)
      .join("\n");

  const canContinue = (n: number) => {
    if (isAnyUploading) return false;
    if (n === 1) return Boolean(selectedProduct);
    if (n === 2) {
      if (selectedProductSizes.length > 0) return Boolean(selectedSize);
      return true;
    }
    if (n === 3) {
      if (!requiresPetPhotos) return true;
      if (whatsappGuestMode || skipPhotosForNow) return true;
      return Boolean(photos.front && photos.leftSide && photos.rightSide && photos.tail);
    }
    if (n === 4) {
      const needsSinglePetName = cartItems.length === 0 && requiresPetPhotos;
      return (
        (!needsSinglePetName || name.trim().length > 0) &&
        ownerName.trim().length > 0 &&
        (ownerPhone.trim().length > 0 || ownerEmail.trim().length > 0)
      );
    }
    return true;
  };

  const handleGoogleSignIn = async () => {
    setOtpError("");
    setOtpMessage("");
    setError("");
    await persistCurrentDraft();

    const targetNext = "/order?resume=1#order-builder";
    if (!supabase) {
      router.push(`/auth?next=${encodeURIComponent(targetNext)}`);
      return;
    }

    setGoogleBusy(true);
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(targetNext)}`;
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthErr) {
        setOtpError(oauthErr.message || "Could not start Google sign-in.");
        setGoogleBusy(false);
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Could not start Google sign-in.");
      setGoogleBusy(false);
    }
  };

  const handleRequestInlineOtp = async () => {
    const email = (otpEmail || ownerEmail).trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setOtpError("Enter a valid email address first.");
      return;
    }
    setOtpError("");
    setOtpMessage("");
    setOtpBusy(true);
    try {
      await api("/api/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setOtpSent(true);
      setOtpMessage(`6-digit code sent to ${email}.`);
      if (!ownerEmail) setOwnerEmail(email);
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyInlineOtp = async () => {
    const email = (otpEmail || ownerEmail).trim().toLowerCase();
    const code = otpCode.trim();
    if (!email || code.length < 4) {
      setOtpError("Enter the 6-digit code sent to your email.");
      return;
    }
    setOtpError("");
    setOtpBusy(true);
    try {
      await api("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          email,
          code,
          name: ownerName.trim() || undefined,
        }),
      });
      setOtpMessage(
        step === 3
          ? "Signed in! Photo upload slots are now unlocked."
          : "Signed in! You can now complete payment below."
      );
      setOtpSent(false);
      setOtpCode("");
      refresh();
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleCreateOrder = async (payMethod: "razorpay" | "whatsapp") => {
    setError("");
    setTermsError("");

    if (!acceptedTerms) {
      const msg =
        "Please accept the DIKOR Terms & Conditions and Return & Refund Policy before placing your order.";
      setTermsError(msg);
      setError(msg);
      return;
    }
    if (cartItems.length === 0 && requiresPetPhotos && !name.trim()) {
      setError("Please enter your pet's name before placing your order.");
      setStep(4);
      return;
    }
    if (!ownerName.trim()) {
      setError("Please provide your full name.");
      setStep(4);
      return;
    }
    if (!ownerPhone.trim() && !ownerEmail.trim()) {
      setError("Please provide at least a WhatsApp phone number or email address.");
      setStep(4);
      return;
    }
    if (
      requiresPetPhotos &&
      !skipPhotosForNow &&
      !whatsappGuestMode &&
      missingRequiredSlots.length > 0
    ) {
      setError(`Please upload all 4 required pet angles: ${missingRequiredSlots.join(", ")}.`);
      setStep(3);
      return;
    }

    setBusy(true);

    try {
      const cityLabel = [city.trim(), pincode.trim()].filter(Boolean).join(" ") || "Pan India";
      const photoUrls = allOrderedPhotos.map((p) => p.url).filter(Boolean);
      const photoKeys = allOrderedPhotos.map((p) => p.key).filter((k): k is string => Boolean(k));

      const orderItemsPayload: OrderItem[] = effectiveItems.map((it) => ({
        id: it.id,
        productId: it.productId,
        title: it.title,
        category: it.category,
        sizeId: it.sizeId || undefined,
        sizeLabel: it.sizeLabel,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        advancePct: it.advancePct,
        subjectName: it.subjectName.trim(),
        tagText: it.tagText.trim(),
        notes: it.notes.trim(),
        imageUrl: it.imageUrl,
      }));

      const primaryPetItem = effectiveItems.find(
        (it) => it.category === "Dogs" || it.category === "Cats"
      );
      const primaryItem = primaryPetItem || effectiveItems[0];
      const primaryCategory = primaryItem?.category || "Gifting";

      const orderTitle =
        effectiveItems.length === 1
          ? primaryItem.subjectName
            ? `${primaryItem.subjectName} · ${primaryItem.title}`.slice(0, 100)
            : primaryItem.title.slice(0, 100)
          : `${primaryItem.title} + ${effectiveItems.length - 1} more (${effectiveTotalUnits} items)`.slice(
              0,
              100
            );

      const orderSize =
        effectiveItems.length === 1
          ? primaryItem.quantity > 1
            ? `${primaryItem.quantity}x ${primaryItem.sizeLabel}`
            : primaryItem.sizeLabel
          : effectiveItems
              .map((it) => `${it.quantity}x ${it.sizeLabel}`)
              .join(" + ")
              .slice(0, 120);

      const combinedSubjects = effectiveItems
        .map((it) => it.subjectName)
        .filter(Boolean)
        .join(", ")
        .slice(0, 80);

      const combinedTagTexts = effectiveItems
        .map((it) => it.tagText)
        .filter(Boolean)
        .join(" / ")
        .slice(0, 80);

      const combinedDescription = effectiveItems
        .map((it, idx) => {
          const bits = [
            `${idx + 1}. ${it.title} (${it.sizeLabel} x ${it.quantity})`,
            it.subjectName ? `Subject: ${it.subjectName}` : null,
            it.tagText ? `Personalised name: ${it.tagText}` : null,
            it.notes || null,
          ].filter(Boolean);
          return bits.join(" | ");
        })
        .join("\n")
        .slice(0, 3000);

      const payload = {
        title: orderTitle,
        category: primaryCategory,
        description: combinedDescription,
        photos: photoUrls,
        photoKeys,
        price: totalPrice,
        size: orderSize,
        city: cityLabel,
        customerName: ownerName.trim(),
        customerPhone: ownerPhone.trim() || undefined,
        customerEmail: ownerEmail.trim() || undefined,
        subjectName: combinedSubjects || undefined,
        tagText: combinedTagTexts || undefined,
        advancePct: chosenAdvancePct,
        items: orderItemsPayload,
      };

      const res = await api<{ order: { id: string; trackingToken: string } }>("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const snapshotWaLines = [
        `Hi DIKOR Studio! Order #${res.order.id}`,
        ...buildItemsSummaryLines(effectiveItems),
        totalPrice > 0
          ? chosenAdvancePct === 100
            ? `Total: ${inr(totalPrice)} (100% Full Payment)`
            : `Total: ${inr(totalPrice)} (${chosenAdvancePct}% = ${inr(payNow)} upfront, ${inr(payRemaining)} after video approval)`
          : "Price: Requesting custom quote on WhatsApp",
        `Customer: ${ownerName.trim()}`,
        ownerPhone.trim() ? `Phone: ${ownerPhone.trim()}` : null,
        requiresPetPhotos && allOrderedPhotos.length === 0
          ? "Photos: Sharing 4 pet photos here in WhatsApp chat."
          : null,
        `Tracking: ${window.location.origin}/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}`,
      ]
        .filter(Boolean)
        .join("\n");

      const confirmedSnapshot: ConfirmedOrderInfo = {
        id: res.order.id,
        trackingToken: res.order.trackingToken,
        title: orderTitle,
        totalPrice,
        advancePct: chosenAdvancePct,
        payNow,
        requiresPhotos: requiresPetPhotos,
        photoCount: allOrderedPhotos.length,
        waSummaryText: snapshotWaLines,
      };

      setOrderConfirmed(confirmedSnapshot);
      setCartItems([]);
      await clearDraft();
      try {
        window.localStorage.removeItem(BUILDER_FLAGS_KEY);
      } catch {
        // ignore
      }
      setRestoredFromDraft(false);

      if (payMethod === "razorpay" && totalPrice > 0 && payNow >= 1) {
        const payResult = await startRazorpayCheckout({
          amountPaise: Math.round(payNow * 100),
          currency: "INR",
          receipt: `${res.order.id}_advance`,
          description:
            chosenAdvancePct === 100
              ? `DIKOR Full Payment: ${payload.title}`
              : `DIKOR ${chosenAdvancePct}% Advance: ${payload.title}`,
          orderId: res.order.id,
          paymentType: "advance",
          trackingToken: res.order.trackingToken,
          customerName: ownerName.trim(),
          customerEmail: ownerEmail.trim() || null,
          customerPhone: ownerPhone.trim() || null,
        });

        if (payResult.status === "success") {
          setPaymentSuccess(true);
          router.push(
            `/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}&payment=success`
          );
        } else {
          setError(payResult.message);
        }
      } else {
        window.open(whatsappOrderLink(snapshotWaLines), "_blank", "noopener,noreferrer");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setBusy(false);
    }
  };

  if (orderConfirmed) {
    const canPayOnline = Boolean(me && orderConfirmed.totalPrice > 0 && orderConfirmed.payNow >= 1);
    const payLabel =
      orderConfirmed.advancePct === 100
        ? `Pay Full (${inr(orderConfirmed.payNow)}) via Razorpay`
        : `Pay ${orderConfirmed.advancePct}% Advance (${inr(orderConfirmed.payNow)}) via Razorpay`;

    return (
      <div className="rounded-sm border border-[#1C1917]/15 bg-white p-6 text-center sm:p-8 md:p-12">
        <span className="inline-block rounded-sm border border-[#1D4E32]/30 bg-[#EFF5F0] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1D4E32]">
          Order Reserved
        </span>
        <h3 className="mt-3 font-display text-3xl text-[#1C1917] sm:text-4xl">
          Order #{orderConfirmed.id} Created
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm text-[#57534E]">
          {me
            ? orderConfirmed.totalPrice > 0
              ? orderConfirmed.photoCount === 0 && orderConfirmed.requiresPhotos
                ? `Your custom keepsake order is logged. Pay ${orderConfirmed.advancePct}% (${inr(orderConfirmed.payNow)}) to reserve your sculpting slot, then upload your 4 pet photos on your order page.`
                : `Your custom keepsake order is logged. Complete ${orderConfirmed.advancePct}% payment (${inr(orderConfirmed.payNow)}) to reserve your sculpting slot.`
              : "Your Gifting request is logged. Confirm your custom design and price with our studio on WhatsApp."
            : "Your custom keepsake is logged. Send your details on WhatsApp below or sign in with the same email to track every stage."}
        </p>

        {error && (
          <p
            role="alert"
            className="mx-auto mt-4 max-w-md rounded-sm border-l-2 border-[#7D2B33] bg-[#FAEEEE] px-4 py-3 text-sm text-[#7D2B33]"
          >
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          {canPayOnline && (
            <>
              <RazorpayCheckoutButton
                label={
                  paymentSuccess
                    ? "Payment Verified! Redirecting..."
                    : busy
                      ? "Opening Razorpay..."
                      : payLabel
                }
                disabled={busy || paymentSuccess}
                amountPaise={Math.round(orderConfirmed.payNow * 100)}
                currency="INR"
                receipt={`${orderConfirmed.id}_advance`}
                description={
                  orderConfirmed.advancePct === 100
                    ? `DIKOR Full Payment: #${orderConfirmed.id}`
                    : `DIKOR ${orderConfirmed.advancePct}% Advance: #${orderConfirmed.id}`
                }
                orderId={orderConfirmed.id}
                paymentType="advance"
                trackingToken={orderConfirmed.trackingToken}
                customerName={ownerName.trim()}
                customerEmail={ownerEmail.trim() || null}
                customerPhone={ownerPhone.trim() || null}
                onStart={() => setError("")}
                onSuccess={() => {
                  setError("");
                  setPaymentSuccess(true);
                  router.push(
                    `/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}&payment=success`
                  );
                }}
                onCancel={(msg) => setError(msg)}
                onError={(msg) => setError(msg)}
              />
              <Link
                href={`/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}`}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-sm border border-[#1C1917]/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                {orderConfirmed.photoCount === 0 && orderConfirmed.requiresPhotos
                  ? "View Order & Upload Photos"
                  : "View Order"}
              </Link>
            </>
          )}
          {!me && (
            <Link
              href={`/auth?next=${encodeURIComponent(
                `/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}`
              )}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#1C1917] px-7 py-3 text-xs font-bold uppercase tracking-[0.14em] text-[#FAF5EC] transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              Sign in to track
            </Link>
          )}
          <a
            href={whatsappOrderLink(orderConfirmed.waSummaryText)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917]/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            <MessageCircle className="h-4 w-4 text-[#1D4E32]" aria-hidden="true" />
            {orderConfirmed.photoCount === 0 && orderConfirmed.requiresPhotos
              ? "Send Photos on WhatsApp"
              : "Chat on WhatsApp"}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      id="order-builder"
      className={`rounded-sm border border-[#1C1917]/15 bg-white ${
        compact ? "p-5" : "p-5 sm:p-6 md:p-8"
      }`}
    >
      {/* Restored draft banner */}
      {restoredFromDraft && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] px-4 py-3 text-xs">
          <p className="font-medium text-[#1C1917]">
            {allOrderedPhotos.length > 0 || cartItems.length > 0
              ? "Your saved draft, cart items, and uploaded photos were restored."
              : "Your saved order draft was restored."}
          </p>
          <button
            type="button"
            onClick={handleResetDraft}
            className="min-h-[44px] cursor-pointer rounded-sm px-3 font-bold uppercase tracking-wider text-[#934F5B] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            Start fresh
          </button>
        </div>
      )}

      {/* Non-jumping step header */}
      <ol className="mb-6 grid grid-cols-5 gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] sm:gap-2 sm:text-xs">
        {STEP_META.map(({ label, Icon }, i) => {
          const n = i + 1;
          const done = n < step;
          const cur = n === step;
          return (
            <li key={label} className="min-w-0">
              <button
                type="button"
                disabled={n > step}
                onClick={() => {
                  if (n < step) setStep(n);
                }}
                aria-current={cur ? "step" : undefined}
                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border px-1.5 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] sm:px-2.5 ${
                  done
                    ? "cursor-pointer border-[#9E7B34] bg-[#9E7B34]/15 text-[#1C1917]"
                    : cur
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                      : "cursor-not-allowed border-[#1C1917]/15 bg-[#FAF5EC]/50 text-[#57534E]"
                }`}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#6D5218]" aria-hidden="true" />
                ) : (
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="hidden truncate sm:inline">{label}</span>
                <span className="sm:hidden">{n}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Multi-Item Cart Panel */}
      {(cartItems.length > 0 || highlightCart) && (
        <div
          id="cart"
          ref={cartPanelRef}
          className={`mb-6 scroll-mt-24 rounded-sm p-4 sm:p-5 ${
            highlightCart || cartItems.length > 0
              ? "border-2 border-[#9E7B34]/60 bg-[#FAF5EC]"
              : "border border-[#1C1917]/15 bg-[#FAF7F2]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#6D5218]" aria-hidden="true" />
              <h2 className="font-display text-lg text-[#1C1917]">
                Order Cart ({totalCartUnits} {totalCartUnits === 1 ? "item" : "items"})
              </h2>
            </div>
            {cartItems.length > 0 && (
              <div className="text-right">
                <span className="text-xs text-[#57534E]">Cart Subtotal: </span>
                <span className="font-display text-lg font-bold text-[#1C1917]">
                  {totalPrice > 0 ? inr(totalPrice) : "Quote on WhatsApp"}
                </span>
                {hasQuoteOnlyItems && totalPrice > 0 && (
                  <span className="block text-[11px] text-[#934F5B]">
                    Includes custom WhatsApp quote item(s)
                  </span>
                )}
              </div>
            )}
          </div>

          {cartNotice && (
            <p
              role="status"
              className="mt-3 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-3 py-2 text-xs font-semibold text-[#1D4E32]"
            >
              {cartNotice}
            </p>
          )}

          {cartItems.length === 0 ? (
            <p className="mt-3 text-xs text-[#57534E]">
              Your cart has no extra items yet. Select any product below and click &quot;Add to Cart &amp; Pick Another&quot; to bundle multiple keepsakes, display bases, or gifts together.
            </p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-[#1C1917]/10 border-t border-[#1C1917]/10">
                {cartItems.map((it) => {
                  const lineTotal = it.unitPrice > 0 ? it.unitPrice * it.quantity : 0;
                  return (
                    <li
                      key={it.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={it.imageUrl || "/images/decor.webp"}
                            alt={it.title}
                            width={56}
                            height={56}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-[#1C1917]">{it.title}</span>
                            <span className="rounded-sm border border-[#1C1917]/15 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#934F5B]">
                              {it.category}
                            </span>
                          </div>
                          <p className="text-xs text-[#57534E]">{it.sizeLabel}</p>
                          {(it.subjectName || it.tagText) && (
                            <p className="mt-0.5 text-xs text-[#1C1917]">
                              {it.subjectName ? `For: ${it.subjectName}` : ""}
                              {it.subjectName && it.tagText ? " · " : ""}
                              {it.tagText ? `Name: "${it.tagText}"` : ""}
                            </p>
                          )}
                          {it.notes && (
                            <p className="mt-0.5 truncate text-[11px] text-[#57534E]">
                              Notes: {it.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                        <div className="flex items-center rounded-sm border border-[#1C1917]/20 bg-white">
                          <button
                            type="button"
                            disabled={it.quantity <= 1}
                            onClick={() => handleCartQtyDelta(it.id, -1)}
                            aria-label={`Decrease quantity of ${it.title}`}
                            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#1C1917] transition hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-[28px] px-1 text-center text-xs font-bold tabular-nums text-[#1C1917]">
                            {it.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={it.quantity >= 10}
                            onClick={() => handleCartQtyDelta(it.id, 1)}
                            aria-label={`Increase quantity of ${it.title}`}
                            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#1C1917] transition hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="min-w-[92px] text-right">
                          <p className="text-sm font-bold tabular-nums text-[#1C1917]">
                            {lineTotal > 0 ? inr(lineTotal) : "Quote on WhatsApp"}
                          </p>
                          {it.quantity > 1 && it.unitPrice > 0 && (
                            <p className="text-[11px] tabular-nums text-[#57534E]">
                              {inr(it.unitPrice)} each
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveCartItem(it.id)}
                          aria-label={`Remove ${it.title} from cart`}
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-2.5 text-xs font-bold text-[#7D2B33] transition hover:border-[#7D2B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#1C1917]/10 pt-3">
                {step < 3 ? (
                  <>
                    <p className="text-xs text-[#57534E]">
                      Pick another item below or continue directly with your cart.
                    </p>
                    <GoldButton type="button" onClick={handleSkipAddAndContinueWithCart}>
                      Proceed with Cart ({totalCartUnits})
                    </GoldButton>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-[#57534E]">
                      Want to add a Display Base pedestal or another gift?
                    </p>
                    <GhostButton
                      type="button"
                      onClick={() => {
                        setComposerEngaged(false);
                        setStep(1);
                      }}
                    >
                      + Add Another Item
                    </GhostButton>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-sm border-l-2 border-[#7D2B33] bg-[#FAEEEE] px-4 py-3 text-sm text-[#7D2B33]"
        >
          {error}
        </p>
      )}

      {/* Compact Single-Screen Product Grid (Step 1) */}
      {step === 1 && (
        <div className="min-h-[340px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#1C1917] sm:text-2xl">Choose a Product</h2>
              <p className="mt-0.5 text-xs text-[#57534E]">
                PLA 3D printed &amp; hand-painted in Jalandhar · Free personalised name included.
              </p>
            </div>
            {catalogLoading && (
              <span className="text-xs font-medium text-[#57534E]">Syncing catalog...</span>
            )}
          </div>

          {catalogError && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#9E7B34]/40 bg-[#FAF7F2] px-4 py-2.5 text-xs text-[#1C1917]">
              <span>{catalogError}</span>
              <button
                type="button"
                onClick={() => void fetchLiveProducts()}
                className="min-h-[44px] cursor-pointer rounded-sm border border-[#1C1917]/20 bg-white px-3 text-xs font-bold uppercase tracking-wider text-[#1C1917] hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Retry Sync
              </button>
            </div>
          )}

          {/* Category Tabs */}
          <div
            className="mt-4 flex flex-wrap gap-1.5 sm:gap-2"
            role="tablist"
            aria-label="Filter products by category"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = categoryTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryTab(tab)}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                    active
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                      : "border-[#1C1917]/15 bg-[#FAF7F2] text-[#57534E] hover:border-[#1C1917]/40 hover:text-[#1C1917]"
                  }`}
                >
                  <span>{tab}</span>
                  <span className="opacity-75">({categoryCounts[tab]})</span>
                </button>
              );
            })}
          </div>

          {/* Compact 4-up Single-View Grid with Small Thumbnails */}
          {filteredProducts.length === 0 ? (
            <div className="mt-4 rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2] p-6 text-center">
              <p className="text-sm font-semibold text-[#1C1917]">
                No active products in {categoryTab} right now.
              </p>
              <button
                type="button"
                onClick={() => setCategoryTab("All")}
                className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-[#1C1917]/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                View All Products
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {filteredProducts.map((prod) => {
                const isSelected = selectedProduct.id === prod.id;
                const summary = getProductCardPriceSummary(prod);
                const normCat = normalizeOrderCategory(prod.category);

                return (
                  <button
                    key={prod.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectProduct(prod)}
                    className={`flex h-full w-full cursor-pointer flex-col justify-between rounded-sm border-2 p-3 text-left transition active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                      isSelected
                        ? "border-[#1C1917] bg-[#FAF5EC]"
                        : "border-[#1C1917]/12 bg-[#FAF7F2]/45 hover:border-[#1C1917]/40"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-0.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={prod.imageUrl}
                          alt={prod.title}
                          width={48}
                          height={48}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#934F5B]">
                            {normCat}
                          </span>
                          {isSelected && (
                            <span className="rounded-sm bg-[#1C1917] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FAF5EC]">
                              Selected
                            </span>
                          )}
                        </div>
                        <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug text-[#1C1917]">
                          {prod.title}
                        </h3>
                      </div>
                    </div>

                    <div className="mt-2.5 flex w-full items-baseline justify-between gap-1.5 border-t border-[#1C1917]/10 pt-2">
                      <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                        {summary.sizeMeta}
                      </span>
                      <span
                        className={`shrink-0 font-display text-sm font-bold ${
                          summary.priced ? "text-[#6D5218]" : "text-[11px] font-bold text-[#934F5B]"
                        }`}
                      >
                        {summary.priceText}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-3 text-[11px] text-[#57534E]">
            * Display bases are sold separately under Gifting. Ships in insured cushioned packaging.
          </p>
        </div>
      )}

      {/* STEP 2: Scale, Personalisation & Multi-Item Cart */}
      {step === 2 && (
        <div>
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1C1917]/10 pb-4">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedProduct.imageUrl}
                  alt={selectedProduct.title}
                  width={56}
                  height={56}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#934F5B]">
                  {selectedProductCategory}
                </p>
                <h2 className="font-display text-2xl text-[#1C1917] sm:text-3xl">
                  {selectedProduct.title}
                </h2>
              </div>
            </div>

            <Link
              href="/how-to-order?from=order&step=2#size-guide"
              onClick={handleGuideLinkClick("/how-to-order?from=order&step=2#size-guide")}
              className="inline-flex min-h-[44px] items-center rounded-sm border border-[#9E7B34]/45 bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              Size comparison &amp; finish guide
            </Link>
          </div>

          <p className="mt-3 text-sm text-[#57534E]">
            Free personalised name included. Delivery in {DELIVERY_WINDOW_TEXT} (8 days studio craft + courier transit).
          </p>

          {/* Size Selection */}
          <div className="mt-5">
            {selectedProductSizes.length > 0 ? (
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#57534E]">
                  Select Size
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedProductSizes.map((sz) => {
                    const resolved = resolveSizePrice(selectedProduct, sz);
                    const active = selectedSize?.id === sz.id;
                    return (
                      <button
                        key={sz.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSizeId(sz.id);
                          setComposerEngaged(true);
                          pushConfig(
                            selectedProductCategory,
                            sz.label,
                            resolved > 0 ? inr(resolved) : "Quote on WhatsApp"
                          );
                        }}
                        className={`flex min-h-[96px] cursor-pointer flex-col justify-between rounded-sm border-2 p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                          active
                            ? "border-[#1C1917] bg-[#FAF5EC]"
                            : "border-[#1C1917]/12 bg-[#FAF7F2]/50 hover:border-[#1C1917]/40"
                        }`}
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <span className="font-display text-lg font-bold text-[#1C1917]">
                            {sz.label}
                          </span>
                          {sz.popular && (
                            <span className="shrink-0 rounded-sm border border-[#9E7B34]/50 bg-[#F9F3E4] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6D5218]">
                              Popular
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex w-full items-baseline justify-between gap-2">
                          <span className="text-xs text-[#57534E]">PLA 3D print + hand-painted</span>
                          <span className="font-display text-xl font-bold text-[#6D5218]">
                            {resolved > 0 ? inr(resolved) : "Quote on WhatsApp"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : selectedProduct.basePrice > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border-2 border-[#1C1917] bg-[#FAF5EC] p-4">
                <div>
                  <p className="text-sm font-bold text-[#1C1917]">Standard Studio Edition</p>
                  <p className="text-xs text-[#57534E]">
                    {selectedProduct.description ||
                      selectedProduct.tagline ||
                      "PLA 3D printed and hand-painted with free personalised name."}
                  </p>
                </div>
                <span className="font-display text-2xl font-bold text-[#6D5218]">
                  {inr(selectedProduct.basePrice)}
                </span>
              </div>
            ) : (
              <div className="rounded-sm border-2 border-[#1C1917] bg-[#FAF5EC] p-5">
                <p className="font-semibold text-[#1C1917]">Custom Quote on WhatsApp</p>
                <p className="mt-1 text-sm leading-relaxed text-[#57534E]">
                  {selectedProduct.description ||
                    selectedProduct.tagline ||
                    "Order a custom 3D gift, name keepsake, or standalone Display Base pedestal. Our studio confirms exact sizing and pricing personally on WhatsApp."}
                </p>
                <a
                  href={whatsappOrderLink(waDisplayBaseSummary())}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                >
                  <MessageCircle className="h-4 w-4 text-[#1D4E32]" aria-hidden="true" />
                  Ask Quote on WhatsApp
                </a>
              </div>
            )}
          </div>

          {/* Item Customisation Inputs */}
          <div className="mt-6 space-y-4 rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2]/60 p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={
                  selectedProductCategory === "Gifting"
                    ? "Subject / Recipient Name"
                    : "Pet / Subject Name"
                }
              >
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setComposerEngaged(true);
                  }}
                  placeholder={
                    selectedProductCategory === "Gifting"
                      ? "e.g. Anniversary Name Plaque"
                      : "e.g. Bruno"
                  }
                  maxLength={60}
                />
              </Field>

              <Field
                label="Free Personalised Name Text"
                hint="Included free of charge with your keepsake."
              >
                <input
                  className={inputCls}
                  value={tagText}
                  onChange={(e) => {
                    setTagText(e.target.value);
                    setComposerEngaged(true);
                  }}
                  placeholder="e.g. Bruno · Forever Loved"
                  maxLength={40}
                />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              <div>
                <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-[#57534E]">
                  Quantity (1-10)
                </span>
                <div className="flex items-center rounded-sm border border-[#1C1917]/20 bg-white">
                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => {
                      setQuantity((q) => Math.max(1, q - 1));
                      setComposerEngaged(true);
                    }}
                    aria-label="Decrease item quantity"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#1C1917] transition hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="flex-1 text-center text-sm font-bold tabular-nums text-[#1C1917]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={quantity >= 10}
                    onClick={() => {
                      setQuantity((q) => Math.min(10, q + 1));
                      setComposerEngaged(true);
                    }}
                    aria-label="Increase item quantity"
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#1C1917] transition hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <Field label="Item Notes (markings, collar, pose, or custom gift notes)">
                <textarea
                  className={`${inputCls} min-h-[44px]`}
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setComposerEngaged(true);
                  }}
                  placeholder="e.g. white chest patch, sitting pose, red collar"
                  maxLength={400}
                />
              </Field>
            </div>

            {currentUnitPrice > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1C1917]/10 pt-3 text-xs">
                <span className="text-[#57534E]">
                  Item Subtotal ({quantity} x {inr(currentUnitPrice)})
                </span>
                <span className="font-display text-lg font-bold text-[#1C1917]">
                  {inr(currentUnitPrice * quantity)}
                </span>
              </div>
            )}
          </div>

          {cartItems.length > 0 && composerEngaged && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] px-4 py-2.5 text-xs text-[#1C1917]">
              <span>
                Continuing will include <strong>{selectedProduct.title}</strong> alongside your{" "}
                {cartItems.length} existing cart {cartItems.length === 1 ? "item" : "items"}.
              </span>
              <button
                type="button"
                onClick={handleSkipAddAndContinueWithCart}
                className="min-h-[44px] cursor-pointer px-2 font-bold text-[#934F5B] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Skip this &amp; use existing cart only
              </button>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Authenticated Upload vs Guest WhatsApp Flow */}
      {step === 3 && (
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#1C1917] sm:text-3xl">
                {requiresPetPhotos
                  ? "Share your 4 craft angles"
                  : "Reference inspiration or sketches (optional)"}
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                {requiresPetPhotos
                  ? "All 4 angles help our Jalandhar sculptors match ear set, coat patches, stance, and tail carriage."
                  : "Photos are optional for Gifting & Display Base items. Signed-in accounts can upload reference sketches or logos, or proceed directly."}
              </p>
            </div>

            <Link
              href="/how-to-order?from=order&step=3#photo-guide"
              onClick={handleGuideLinkClick("/how-to-order?from=order&step=3#photo-guide")}
              className="inline-flex min-h-[44px] items-center rounded-sm border border-[#9E7B34]/45 bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              4-angle photo tips -&gt; How to Order
            </Link>
          </div>

          {loading ? (
            <div className="mt-5 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC] p-6 text-sm text-[#57534E]">
              Checking sign-in status...
            </div>
          ) : me !== null ? (
            <>
              {requiresPetPhotos && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {skipPhotosForNow
                        ? "Photos skipped for now (upload after ordering)"
                        : "Signed in: upload 4 photos now, or pay first and upload later"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      {skipPhotosForNow
                        ? "Complete your order and advance payment now, then upload your 4 pet photos inside your order page."
                        : "Prefer to reserve your sculpting slot first? Toggle this option to upload photos after checkout."}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-pressed={skipPhotosForNow}
                    onClick={() => {
                      setSkipPhotosForNow((prev) => !prev);
                      setError("");
                    }}
                    className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center rounded-sm border px-4 py-2 text-xs font-bold uppercase tracking-wider transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                      skipPhotosForNow
                        ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                        : "border-[#1C1917]/25 bg-white text-[#1C1917] hover:border-[#1C1917]"
                    }`}
                  >
                    Skip photos for now &amp; upload after order
                  </button>
                </div>
              )}

              {requiresPetPhotos && skipPhotosForNow ? (
                <div className="mt-4 rounded-sm border border-[#1C1917]/15 bg-white p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7B34]" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        Post-order photo upload enabled
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                        You can finish your delivery details, choose your advance split, and pay now. Once confirmed, upload all 4 pet angles from your order page whenever ready.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSkipPhotosForNow(false)}
                        className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center rounded-sm border border-[#1C1917]/20 bg-[#FAF5EC] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                      >
                        Upload 4 photos right now instead
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {requiresPetPhotos && (
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {REQUIRED_SLOTS.map((slot) => (
                        <AngleSlotCard
                          key={slot.key}
                          title={slot.title}
                          subtitle={slot.subtitle}
                          badge={slot.badge}
                          item={photos[slot.key]}
                          uploading={Boolean(uploadingSlots[slot.key])}
                          onSelectFile={(file) => handleSlotUpload(slot.key, file)}
                          onRemove={() => setPhotos((prev) => ({ ...prev, [slot.key]: null }))}
                        />
                      ))}
                    </div>
                  )}

                  {/* Optional Additional Angles / Reference Sketches */}
                  <div className="mt-5 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#1C1917]">
                          {requiresPetPhotos
                            ? "Optional Additional Angles"
                            : "Reference Photos or Sketches (Optional)"}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          Collar details, paw pads, logo marks, or gift sketches (up to 4 extra photos, 75 MB max each).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(uploadingSlots.extras) || photos.extras.length >= 4}
                        onClick={() => extraInputRef.current?.click()}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        {uploadingSlots.extras ? "Uploading..." : "Add extra photos"}
                      </button>
                      <input
                        ref={extraInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void handleExtraUpload(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </div>

                    {photos.extras.length > 0 && (
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {photos.extras.map((extra, idx) => (
                          <div
                            key={extra.id}
                            className="relative rounded-sm border border-[#1C1917]/15 bg-white p-1.5"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={extra.url}
                              alt={`Extra angle ${idx + 1}`}
                              width={200}
                              height={200}
                              className="aspect-square w-full bg-[#F3ECE1] object-contain p-1"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setPhotos((prev) => ({
                                  ...prev,
                                  extras: prev.extras.filter((x) => x.id !== extra.id),
                                }))
                              }
                              aria-label={`Remove extra photo ${idx + 1}`}
                              className="mt-1.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] text-xs font-semibold text-[#7D2B33] hover:border-[#7D2B33] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {requiresPetPhotos && missingRequiredSlots.length > 0 && (
                    <p className="mt-3 text-xs font-medium text-[#934F5B]">
                      Still needed before next step: {missingRequiredSlots.join(", ")}. Or toggle &quot;Skip photos for now &amp; upload after order&quot; above.
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="mt-5 space-y-4">
              {!requiresPetPhotos && (
                <div className="rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-xs font-medium text-[#1D4E32]">
                  Your selection only contains Gifting / Display Base items, so reference photos are optional. You can sign in to attach sketches, or proceed directly below.
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Option 1: Sign In to Upload Photos Online */}
                <div className="flex min-w-0 flex-col justify-between rounded-sm border-2 border-[#1C1917] bg-[#FAF5EC] p-5">
                  <div>
                    <span className="inline-block rounded-sm border border-[#9E7B34]/50 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6D5218]">
                      Option 1 · Online Upload
                    </span>
                    <h3 className="mt-2.5 font-display text-xl text-[#1C1917]">
                      {requiresPetPhotos
                        ? "Upload Photos Online (Sign In)"
                        : "Sign In to Upload Sketches & Pay Online"}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                      Sign in via Email OTP right here or Continue with Google to unlock online uploaders without losing your cart or selections.
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#1C1917]/10 pt-4">
                    <InlineAuthPanel
                      idPrefix="step3"
                      otpEmail={otpEmail}
                      onChangeOtpEmail={setOtpEmail}
                      otpCode={otpCode}
                      onChangeOtpCode={setOtpCode}
                      otpSent={otpSent}
                      onResetOtp={() => {
                        setOtpSent(false);
                        setOtpCode("");
                        setOtpError("");
                      }}
                      otpBusy={otpBusy}
                      googleBusy={googleBusy}
                      otpMessage={otpMessage}
                      otpError={otpError}
                      verifyLabel="Verify & Unlock Uploader"
                      onGoogleSignIn={() => void handleGoogleSignIn()}
                      onRequestOtp={() => void handleRequestInlineOtp()}
                      onVerifyOtp={() => void handleVerifyInlineOtp()}
                    />
                  </div>
                </div>

                {/* Option 2: WhatsApp Guest (No Login Needed) */}
                <div className="flex min-w-0 flex-col justify-between rounded-sm border border-[#1C1917]/20 bg-white p-5">
                  <div>
                    <span className="inline-block rounded-sm border border-[#B76E79]/40 bg-[#F7E8E4] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#934F5B]">
                      Option 2 · No Login Needed
                    </span>
                    <h3 className="mt-2.5 font-display text-xl text-[#1C1917]">
                      Continue as WhatsApp Guest
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                      Skip website login and online photo uploads. Fill in your delivery details now and share any photos directly in our WhatsApp chat (+91 98780 70123).
                    </p>
                    {whatsappGuestMode && (
                      <p className="mt-3 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-3 py-2 text-xs font-semibold text-[#1D4E32]">
                        WhatsApp Guest mode is selected. You can proceed directly to Step 4.
                      </p>
                    )}
                  </div>

                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        setWhatsappGuestMode(true);
                        setSkipPhotosForNow(false);
                        setError("");
                        setStep(4);
                      }}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917] bg-white px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:bg-[#FAF5EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2"
                    >
                      <MessageCircle className="h-4 w-4 text-[#934F5B]" aria-hidden="true" />
                      Continue as WhatsApp Guest (No Login Needed)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* STEP 4: Details & PIN-code Arrival Estimator */}
      {step === 4 && (
        <div className="space-y-5">
          <h2 className="font-display text-2xl text-[#1C1917] sm:text-3xl">
            Delivery &amp; contact details
          </h2>

          {whatsappGuestMode && !me && (
            <div className="rounded-sm border border-[#B76E79]/40 bg-[#F7E8E4] px-4 py-3 text-xs text-[#1C1917]">
              <strong>WhatsApp Guest Mode:</strong> Complete your details below, then share your photos directly in our WhatsApp chat after submitting.
            </div>
          )}

          {skipPhotosForNow && me && requiresPetPhotos && (
            <div className="rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] px-4 py-3 text-xs text-[#1C1917]">
              <strong>Upload Photos After Order:</strong> Reserve your sculpting slot now and upload your 4 pet photos inside your order page after checkout.
            </div>
          )}

          {cartItems.length === 0 ? (
            <div className="grid gap-5 rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2]/60 p-4 sm:grid-cols-2">
              <Field
                label={
                  selectedProductCategory === "Gifting"
                    ? "Gift / Occasion Name"
                    : "Pet Name *"
                }
              >
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    selectedProductCategory === "Gifting"
                      ? "e.g. Anniversary Name Sign"
                      : "e.g. Bruno"
                  }
                  maxLength={60}
                />
              </Field>
              <Field
                label="Free Personalised Name Text"
                hint="Included free of charge with your keepsake."
              >
                <input
                  className={inputCls}
                  value={tagText}
                  onChange={(e) => setTagText(e.target.value)}
                  placeholder="e.g. Bruno · Forever Loved"
                  maxLength={40}
                />
              </Field>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#1C1917]/15 bg-[#FAF7F2] px-4 py-3 text-xs">
              <span className="text-[#1C1917]">
                Confirming delivery details for <strong>{effectiveTotalUnits}</strong>{" "}
                {effectiveTotalUnits === 1 ? "item" : "items"} in your cart.
              </span>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] cursor-pointer px-2 font-bold text-[#934F5B] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Edit items
              </button>
            </div>
          )}

          <Field label="Your Full Name *">
            <input
              className={inputCls}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g. Rahul Sharma"
              maxLength={80}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="WhatsApp / Phone *">
              <input
                className={inputCls}
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                maxLength={20}
              />
            </Field>
            <Field
              label="Email Address *"
              hint="Used for Email OTP login, order updates & 360-degree video alerts."
            >
              <input
                type="email"
                className={inputCls}
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="e.g. rahul@example.com"
                maxLength={80}
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Delivery City">
              <input
                className={inputCls}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Mumbai"
                maxLength={50}
              />
            </Field>
            <Field label="6-Digit PIN Code" hint="Estimates exact courier arrival time.">
              <input
                className={inputCls}
                inputMode="numeric"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="e.g. 400001"
                maxLength={6}
              />
            </Field>
          </div>

          {deliveryEta && (
            <div className="rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC] p-4 text-xs">
              <p className="font-bold uppercase tracking-[0.14em] text-[#6D5218]">
                Estimated Delivery for PIN {deliveryEta.pincode}
              </p>
              <p className="mt-1 text-[#1C1917]">
                <strong>
                  {deliveryEta.totalMinDays}-{deliveryEta.totalMaxDays} days total
                </strong>{" "}
                ({deliveryEta.dispatchDays} days studio dispatch + {deliveryEta.transitMinDays}-
                {deliveryEta.transitMaxDays} days courier to {deliveryEta.regionLabel}). Expected window:{" "}
                <strong>{deliveryEta.deliveryWindowLabel}</strong>.
              </p>
            </div>
          )}

          {cartItems.length === 0 && (
            <Field label="Studio Notes (markings, collar, custom instructions)">
              <textarea
                className={`${inputCls} min-h-24`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. white chest patch, sitting pose, red collar"
                maxLength={1000}
              />
            </Field>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1C1917]/10 pt-4 text-xs">
            <span className="text-[#57534E]">* Display base sold separately under Gifting.</span>
            <a
              href={whatsappOrderLink(waDisplayBaseSummary())}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 font-semibold text-[#934F5B] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Ask for Display Base quote on WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* STEP 5: Checkout, Customer Advance Split Choice & T&C Acceptance */}
      {step === 5 && (
        <div>
          <h2 className="font-display text-2xl text-[#1C1917] sm:text-3xl">Review &amp; confirm</h2>

          {/* Full Itemized Summary */}
          <div className="mt-5 space-y-4 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/70 p-4 text-sm sm:p-5">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#6D5218]">
                Itemized Summary ({effectiveTotalUnits}{" "}
                {effectiveTotalUnits === 1 ? "piece" : "pieces"})
              </p>
              <ul className="divide-y divide-[#1C1917]/10 rounded-sm border border-[#1C1917]/10 bg-white">
                {effectiveItems.map((it) => {
                  const lineTotal = it.unitPrice > 0 ? it.unitPrice * it.quantity : 0;
                  return (
                    <li
                      key={it.id}
                      className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={it.imageUrl || "/images/decor.webp"}
                            alt={it.title}
                            width={48}
                            height={48}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 text-xs">
                          <p className="font-bold text-[#1C1917]">
                            {it.title} ({it.category})
                          </p>
                          <p className="text-[#57534E]">
                            {it.sizeLabel} x {it.quantity}
                          </p>
                          {(it.subjectName || it.tagText) && (
                            <p className="text-[#1C1917]">
                              {it.subjectName ? `Subject: ${it.subjectName}` : ""}
                              {it.subjectName && it.tagText ? " · " : ""}
                              {it.tagText ? `Personalised name: "${it.tagText}"` : ""}
                            </p>
                          )}
                          {it.notes && <p className="text-[#57534E]">Notes: {it.notes}</p>}
                        </div>
                      </div>
                      <div className="text-right text-xs sm:shrink-0">
                        <p className="text-sm font-bold tabular-nums text-[#1C1917]">
                          {lineTotal > 0 ? inr(lineTotal) : "Quote on WhatsApp"}
                        </p>
                        {it.quantity > 1 && it.unitPrice > 0 && (
                          <p className="text-[11px] text-[#57534E]">
                            {it.quantity} x {inr(it.unitPrice)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-2 border-t border-[#1C1917]/10 pt-3 text-xs sm:text-sm">
              <p className="flex justify-between gap-4">
                <span className="text-[#57534E]">Craft finish</span>
                <span className="text-right font-medium text-[#1C1917]">
                  PLA 3D print + hand-painted
                </span>
              </p>
              <p className="flex justify-between gap-4">
                <span className="text-[#57534E]">Photos</span>
                <span className="text-right font-semibold text-[#1C1917]">
                  {allOrderedPhotos.length > 0
                    ? `${allOrderedPhotos.length} uploaded`
                    : !requiresPetPhotos
                      ? "Optional for Gifting"
                      : skipPhotosForNow
                        ? "Upload after order in dashboard"
                        : whatsappGuestMode
                          ? "Share 4 photos in WhatsApp chat"
                          : "0 uploaded"}
                </span>
              </p>
              <p className="flex justify-between gap-4">
                <span className="text-[#57534E]">Expected delivery</span>
                <span className="text-right font-semibold text-[#1C1917]">
                  {deliveryEta
                    ? `${deliveryEta.totalMinDays}-${deliveryEta.totalMaxDays} days (${deliveryEta.deliveryWindowLabel})`
                    : DELIVERY_WINDOW_TEXT}
                </span>
              </p>
            </div>

            <div className="border-t border-[#1C1917]/10 pt-3">
              {totalPrice > 0 ? (
                <>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-base font-semibold text-[#1C1917]">Order Total</span>
                    <span className="font-display text-2xl font-bold text-[#1C1917]">
                      {inr(totalPrice)}
                    </span>
                  </div>
                  {hasQuoteOnlyItems && (
                    <p className="mt-1 text-xs font-medium text-[#934F5B]">
                      Includes custom-quoted item(s) whose pricing will be confirmed with you on WhatsApp.
                    </p>
                  )}

                  {/* Advance % Control */}
                  <div className="mt-4 rounded-sm border border-[#9E7B34]/40 bg-white p-4">
                    {minAdv < 100 ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                            Choose Upfront Payment Split
                          </span>
                          <span className="text-xs font-semibold text-[#6D5218]">
                            Min {minAdv}% required
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          {[
                            { pct: minAdv, label: `${minAdv}% (Minimum)` },
                            ...(minAdv < 85 ? [{ pct: 85, label: "85%" }] : []),
                            { pct: 100, label: "100% (Full)" },
                          ].map((preset) => {
                            const active = chosenAdvancePct === preset.pct;
                            return (
                              <button
                                key={preset.pct}
                                type="button"
                                aria-pressed={active}
                                onClick={() => {
                                  setAdvanceTouched(true);
                                  setCustomerAdvancePct(preset.pct);
                                }}
                                className={`min-h-[44px] cursor-pointer rounded-sm border px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                                  active
                                    ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                                    : "border-[#1C1917]/20 bg-[#FAF7F2] text-[#1C1917] hover:border-[#1C1917]"
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                        </div>

                        <label
                          htmlFor="dikor-advance-slider"
                          className="mt-3 block text-xs font-semibold text-[#57534E]"
                        >
                          Adjust split ({minAdv}% to 100%):{" "}
                          <strong className="text-[#1C1917]">{chosenAdvancePct}% upfront</strong>
                        </label>
                        <input
                          id="dikor-advance-slider"
                          type="range"
                          min={minAdv}
                          max={100}
                          step={minAdv % 5 === 0 ? 5 : 1}
                          value={chosenAdvancePct}
                          onChange={(e) => {
                            setAdvanceTouched(true);
                            setCustomerAdvancePct(Number(e.target.value));
                          }}
                          className="mt-1 h-11 w-full cursor-pointer accent-[#9E7B34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                        />

                        <div className="mt-2 grid gap-2 border-t border-[#1C1917]/10 pt-3 text-xs sm:grid-cols-2">
                          <div className="rounded-sm bg-[#F9F3E4] px-3 py-2">
                            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6D5218]">
                              Pay Today ({chosenAdvancePct}%)
                            </span>
                            <span className="font-display text-lg font-bold text-[#1C1917]">
                              {inr(payNow)}
                            </span>
                          </div>
                          <div className="rounded-sm bg-[#FAF7F2] px-3 py-2">
                            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                              Remaining After Approval ({100 - chosenAdvancePct}%)
                            </span>
                            <span className="font-display text-lg font-bold text-[#1C1917]">
                              {chosenAdvancePct === 100 ? "₹0 (Paid in Full)" : inr(payRemaining)}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold uppercase tracking-wider text-[#1C1917]">
                            100% Full Payment ({inr(totalPrice)})
                          </p>
                          <p className="mt-0.5 text-[#57534E]">
                            Zero balance due after 360-degree craft proof video approval.
                          </p>
                        </div>
                        <span className="font-display text-xl font-bold text-[#1D4E32]">
                          {inr(totalPrice)}
                        </span>
                      </div>
                    )}
                  </div>

                  {!me && !loading && (
                    <p className="mt-3 rounded-sm bg-[#F3ECE1] px-3 py-2 text-xs font-semibold text-[#1C1917]">
                      Sign in via Email OTP or Google below to pay online via Razorpay, or send on WhatsApp as a guest.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-[#57534E]">
                  Custom Gifting &amp; Display Base prices are confirmed directly with you on WhatsApp with zero payment until you confirm your design.
                </p>
              )}
            </div>
          </div>

          {/* Mandatory T&C & Return/Refund Policy Acceptance */}
          <div className="mt-5">
            <label
              htmlFor="dikor-accept-terms"
              className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-sm border p-3.5 text-xs leading-relaxed transition ${
                termsError
                  ? "border-[#7D2B33] bg-[#FAEEEE] text-[#1C1917]"
                  : acceptedTerms
                    ? "border-[#1C1917] bg-[#FAF5EC] text-[#1C1917]"
                    : "border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917]/50"
              }`}
            >
              <input
                id="dikor-accept-terms"
                type="checkbox"
                checked={acceptedTerms}
                aria-invalid={Boolean(termsError)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAcceptedTerms(checked);
                  if (checked) {
                    setTermsError("");
                    if (error.includes("Terms & Conditions")) setError("");
                  }
                }}
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2"
              />
              <span>
                I accept the DIKOR{" "}
                <Link
                  href="/terms-and-conditions"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-[#934F5B] underline underline-offset-2 hover:text-[#1C1917]"
                >
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link
                  href="/return-refund-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-[#934F5B] underline underline-offset-2 hover:text-[#1C1917]"
                >
                  Return &amp; Refund Policy
                </Link>
                , and confirm Display Bases are sold separately under Gifting.
              </span>
            </label>
            {termsError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-[#7D2B33]">
                {termsError}
              </p>
            )}
          </div>

          {totalPrice > 0 ? (
            loading ? (
              <p className="mt-5 text-sm text-[#57534E]">Checking account status...</p>
            ) : me ? (
              <div className="mt-6 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <GoldButton
                    type="button"
                    disabled={busy}
                    className="flex-1"
                    onClick={() => handleCreateOrder("razorpay")}
                  >
                    {busy
                      ? "Reserving..."
                      : chosenAdvancePct === 100
                        ? `Pay Full (${inr(payNow)}) via Razorpay`
                        : `Pay ${chosenAdvancePct}% Advance (${inr(payNow)}) via Razorpay`}
                  </GoldButton>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageCircle className="h-4 w-4 text-[#1D4E32]" aria-hidden="true" />
                    Order via WhatsApp
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7B34]" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {chosenAdvancePct === 100
                        ? `Quick sign-in to pay full amount (${inr(payNow)})`
                        : `Quick sign-in to pay ${chosenAdvancePct}% advance (${inr(payNow)})`}
                    </p>
                    <p className="mt-1 text-xs text-[#57534E]">
                      Your cart, order details, and photos are saved automatically. Verify via Email OTP or Google right here, or submit as a WhatsApp guest below.
                    </p>
                  </div>
                </div>

                {/* Inline Email OTP + Google flow */}
                <div className="mt-4 border-t border-[#1C1917]/10 pt-4">
                  <InlineAuthPanel
                    idPrefix="step5"
                    otpEmail={otpEmail}
                    onChangeOtpEmail={setOtpEmail}
                    otpCode={otpCode}
                    onChangeOtpCode={setOtpCode}
                    otpSent={otpSent}
                    onResetOtp={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setOtpError("");
                    }}
                    otpBusy={otpBusy}
                    googleBusy={googleBusy}
                    otpMessage={otpMessage}
                    otpError={otpError}
                    verifyLabel="Verify & Pay"
                    onGoogleSignIn={() => void handleGoogleSignIn()}
                    onRequestOtp={() => void handleRequestInlineOtp()}
                    onVerifyOtp={() => void handleVerifyInlineOtp()}
                  />
                </div>

                <div className="mt-4 border-t border-[#1C1917]/10 pt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageCircle className="h-4 w-4 text-[#1D4E32]" aria-hidden="true" />
                    {busy ? "Submitting guest order..." : "Send on WhatsApp as Guest"}
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleCreateOrder("whatsapp")}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-sm bg-[#1C1917] px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.14em] text-[#FAF5EC] transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {busy ? "Creating quote request..." : "Save & Confirm on WhatsApp"}
              </button>
              <a
                href={whatsappOrderLink(waSummary())}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  if (!acceptedTerms) {
                    e.preventDefault();
                    const msg =
                      "Please accept the DIKOR Terms & Conditions and Return & Refund Policy before placing your order.";
                    setTermsError(msg);
                    setError(msg);
                  }
                }}
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center text-xs font-semibold text-[#934F5B] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Or open WhatsApp directly with pre-filled summary
              </a>
            </div>
          )}

        </div>
      )}

      {/* Fixed Non-Jumping Step Navigation Bar across ALL 5 steps */}
      <div className="sticky bottom-0 z-20 -mx-5 mt-6 flex items-center justify-between gap-2.5 border-t border-[#1C1917]/15 bg-white/95 px-5 py-3.5 backdrop-blur-sm sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        <div className="shrink-0">
          {step > 1 ? (
            <GhostButton type="button" onClick={() => setStep(step - 1)} className="px-5">
              Back
            </GhostButton>
          ) : (
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-[#1C1917]/20 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-[#1C1917] transition-all hover:border-[#1C1917] active:scale-[0.98]"
            >
              Home
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {step === 1 && (
            <>
              {cartItems.length > 0 && (
                <GhostButton type="button" onClick={handleSkipAddAndContinueWithCart} className="px-4">
                  Cart ({totalCartUnits})
                </GhostButton>
              )}
              <GoldButton
                type="button"
                disabled={!canContinue(1)}
                onClick={() => {
                  setComposerEngaged(true);
                  setStep(2);
                }}
              >
                Continue
              </GoldButton>
            </>
          )}

          {step === 2 && (
            <>
              <GhostButton
                type="button"
                disabled={!canContinue(2)}
                onClick={handleAddToCartAndPickAnother}
                className="px-4"
              >
                + Add to Cart
              </GhostButton>
              <GoldButton type="button" disabled={!canContinue(2)} onClick={handleContinueFromStep2}>
                Continue
              </GoldButton>
            </>
          )}

          {step === 3 && (
            <GoldButton
              type="button"
              disabled={!canContinue(3) || (me === null && requiresPetPhotos && !whatsappGuestMode)}
              onClick={() => setStep(4)}
            >
              {isAnyUploading ? "Uploading..." : "Continue"}
            </GoldButton>
          )}

          {step === 4 && (
            <GoldButton type="button" disabled={!canContinue(4)} onClick={() => setStep(5)}>
              Continue
            </GoldButton>
          )}

          {step === 5 && (
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Step 5 of 5 · Confirm Above
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
