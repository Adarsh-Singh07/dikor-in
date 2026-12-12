"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  MessageCircle,
  Plus,
  Ruler,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth, api } from "@/lib/client";
import { supabase } from "@/lib/supabase";
import { prefetchRazorpayCheckout, startRazorpayCheckout } from "@/lib/razorpay-client";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import { GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import {
  CATEGORIES,
  DELIVERY_WINDOW_TEXT,
  PRODUCT_SIZES,
  inr,
  splitFor,
  priceFor,
  whatsappOrderLink,
  catalogKeyToStoreCategory,
} from "@/lib/catalog";
import { estimateDeliveryByPincode } from "@/lib/pincode";
import {
  clearDraft,
  createEmptyDraftPhotos,
  loadDraft,
  saveDraft,
  type DraftPhotoItem,
  type DraftPhotos,
  type RequiredAngleKey,
} from "@/lib/draft-store";

export interface BuilderSummary {
  category: string;
  size: string;
  price: string;
}

const MAX_UPLOAD_BYTES = 75 * 1024 * 1024; // 75 MB
const BUILDER_FLAGS_KEY = "dikor_order_builder_flags_v1";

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
        <p role="alert" className="border-l-2 border-red-700 bg-red-50 px-3 py-2 text-xs text-red-900">
          {otpError}
        </p>
      )}
      {otpMessage && (
        <p role="status" className="border-l-2 border-emerald-700 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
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
          <div className="flex flex-wrap gap-2">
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
              className="min-h-[44px] cursor-pointer px-3 text-xs font-semibold text-[#57534E] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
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
  { label: "Category", Icon: Layers },
  { label: "Scale", Icon: Ruler },
  { label: "Photos", Icon: Camera },
  { label: "Details", Icon: FileText },
  { label: "Confirm", Icon: ShieldCheck },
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
    <div className="flex h-full flex-col justify-between border border-charcoal/15 bg-cream/40 p-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-charcoal">{title}</p>
          <span
            className={`shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              item
                ? "bg-emerald-50 text-emerald-800 border border-emerald-700/20"
                : "bg-blush text-rosegold-dark border border-rosegold/25"
            }`}
          >
            {item ? "Added" : badge}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-charcoal-muted">{subtitle}</p>
      </div>

      <div className="mt-3">
        {item ? (
          <div className="space-y-2.5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-sm border border-[#1C1917]/10 bg-[#F3ECE1] p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={title}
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
                <Upload className="h-3.5 w-3.5" aria-hidden />
                Replace
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={onRemove}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-sm border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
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
            <Camera className="h-6 w-6 text-charcoal-muted" aria-hidden />
            <span className="mt-2 text-xs font-bold uppercase tracking-wider text-charcoal">
              {uploading ? "Uploading photo..." : "Tap to upload photo"}
            </span>
            <span className="mt-0.5 text-[11px] text-charcoal-muted">JPG, PNG, WebP up to 75 MB</span>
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

  const [step, setStep] = useState(1);
  const [category, setCategory] = useState<"Dogs" | "Cats" | "Gifting">("Dogs");
  const [sizeId, setSizeId] = useState("dog-5");
  const [photos, setPhotos] = useState<DraftPhotos>(() => createEmptyDraftPhotos());
  const [uploadingSlots, setUploadingSlots] = useState<Record<string, boolean>>({});
  const [skipPhotosForNow, setSkipPhotosForNow] = useState(false);
  const [whatsappGuestMode, setWhatsappGuestMode] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [name, setName] = useState("");
  const [tagText, setTagText] = useState("");
  const [ownerName, setOwnerName] = useState(me?.name || "");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [ownerEmail, setOwnerEmail] = useState(me?.email || "");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [error, setError] = useState("");
  const [orderConfirmed, setOrderConfirmed] = useState<{ id: string; trackingToken: string } | null>(null);

  // Inline Email OTP + Google sign-in state for Step 3 & Step 5
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");

  const extraInputRef = useRef<HTMLInputElement>(null);

  // Hydrate from URL params or saved draft
  useEffect(() => {
    let cancelled = false;
    async function init() {
      const params = new URLSearchParams(window.location.search);
      const urlCat = params.get("category");
      const isResume = params.get("resume") === "1";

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

      if (draft && (isResume || !urlCat)) {
        setCategory(draft.category);
        setSizeId(draft.sizeId);
        setPhotos(draft.photos);
        setName(draft.name);
        setTagText(draft.tagText);
        setOwnerName(draft.ownerName);
        setOwnerEmail(draft.ownerEmail);
        setOwnerPhone(draft.ownerPhone);
        setCity(draft.city);
        setPincode(draft.pincode);
        setNotes(draft.notes);
        setStep(draft.step >= 1 && draft.step <= 5 ? draft.step : isResume ? 3 : 1);
        setOtpEmail(draft.ownerEmail || "");
        if (restoredFlags) {
          setSkipPhotosForNow(Boolean(restoredFlags.skipPhotosForNow));
          setWhatsappGuestMode(Boolean(restoredFlags.whatsappGuestMode));
          setAcceptedTerms(Boolean(restoredFlags.acceptedTerms));
        }
        if (
          isResume ||
          draft.name ||
          draft.photos.front ||
          draft.photos.leftSide ||
          draft.photos.rightSide ||
          draft.photos.tail ||
          draft.photos.extras.length > 0
        ) {
          setRestoredFromDraft(true);
        }
      } else if (urlCat === "Dogs" || urlCat === "Cats" || urlCat === "Gifting") {
        setCategory(urlCat);
        setSizeId(urlCat === "Dogs" ? "dog-5" : urlCat === "Cats" ? "cat-5" : "");
      }

      setHydrated(true);
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Pre-fill ownerEmail/ownerName and reconcile guest flags once signed in
  useEffect(() => {
    if (!me) return;
    setOwnerName((prev) => prev || me.name || "");
    setOwnerEmail((prev) => prev || me.email || "");
    if (whatsappGuestMode) {
      setWhatsappGuestMode(false);
      if (
        (category === "Dogs" || category === "Cats") &&
        step >= 4 &&
        !(photos.front && photos.leftSide && photos.rightSide && photos.tail)
      ) {
        setSkipPhotosForNow(true);
      }
    }
  }, [me, whatsappGuestMode, category, step, photos]);

  // Keep OTP email aligned with ownerEmail until edited
  useEffect(() => {
    if (ownerEmail && !otpEmail) {
      setOtpEmail(ownerEmail);
    }
  }, [ownerEmail, otpEmail]);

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
      sizeId,
      photos,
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
    sizeId,
    photos,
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

  const isPetCategory = category === "Dogs" || category === "Cats";

  const price = useMemo(() => priceFor(category, sizeId), [category, sizeId]);
  const split = useMemo(() => (price ? splitFor(price) : null), [price]);
  const sizeLabel = useMemo(() => {
    if (!isPetCategory) return "Custom Gifting Quote";
    return PRODUCT_SIZES.find((s) => s.id === sizeId)?.label || "5-inch · Custom Keepsake";
  }, [isPetCategory, sizeId]);

  const sizeOptions = useMemo(() => {
    if (!isPetCategory) return [];
    return PRODUCT_SIZES.filter((s) => s.category === category);
  }, [category, isPetCategory]);

  const deliveryEta = useMemo(() => estimateDeliveryByPincode(pincode), [pincode]);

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
    if (!isPetCategory) return [];
    return REQUIRED_SLOTS.filter((s) => !photos[s.key]).map((s) => s.title);
  }, [isPetCategory, photos]);

  const isAnyUploading = useMemo(
    () => Object.values(uploadingSlots).some(Boolean),
    [uploadingSlots]
  );

  const pushConfig = (c: string, s: string, p: string) => onConfig?.({ category: c, size: s, price: p });

  const handleCategorySelect = (key: "Dogs" | "Cats" | "Gifting") => {
    setCategory(key);
    const sid = key === "Dogs" ? "dog-5" : key === "Cats" ? "cat-5" : "";
    setSizeId(sid);
    const opt = PRODUCT_SIZES.find((s) => s.id === sid);
    pushConfig(
      key,
      opt ? opt.label : "Custom Gifting Quote",
      opt ? inr(opt.price) : "Confirmed on WhatsApp"
    );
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
    setCategory("Dogs");
    setSizeId("dog-5");
    setPhotos(createEmptyDraftPhotos());
    setSkipPhotosForNow(false);
    setWhatsappGuestMode(false);
    setAcceptedTerms(false);
    setTermsError("");
    setName("");
    setTagText("");
    setOwnerPhone("");
    setCity("");
    setPincode("");
    setNotes("");
    setStep(1);
    setRestoredFromDraft(false);
    setError("");
  };

  const waSummary = () => {
    const locationLine = [city.trim(), pincode.trim()].filter(Boolean).join(" - ");
    const photoLine =
      allOrderedPhotos.length > 0
        ? `- Photos uploaded online: ${allOrderedPhotos.length}`
        : skipPhotosForNow
          ? "- Photos: Uploading in order dashboard after advance"
          : "- Photos: Sharing 4 pet photos directly in this WhatsApp chat";
    const lines = [
      "Hi DIKOR! I would like to place an order:",
      `- Category: ${category}`,
      `- Scale: ${sizeLabel}`,
      price
        ? me
          ? `- Total: ${inr(price)} (75% = ${inr(split!.advance)} advance now, ${inr(split!.balance)} before shipping)`
          : `- Total: ${inr(price)}`
        : "- Price: please confirm the custom gifting / display base quote on WhatsApp",
      name ? `- Subject / Recipient: ${name}` : null,
      tagText ? `- Free personalised name: ${tagText}` : null,
      locationLine ? `- Delivery city & PIN: ${locationLine}` : null,
      notes ? `- Notes: ${notes}` : null,
      photoLine,
    ].filter(Boolean);
    return lines.join("\n");
  };

  const waDisplayBaseSummary = () =>
    [
      "Hi DIKOR! I would like a quote for a standalone Display Base pedestal (sold separately under Gifting).",
      isPetCategory ? `- For scale: ${sizeLabel}` : null,
      name ? `- Pet name: ${name}` : null,
      tagText ? `- Personalised name text: ${tagText}` : null,
      pincode ? `- Delivery PIN: ${pincode}` : null,
    ]
      .filter(Boolean)
      .join("\n");

  const canContinue = (n: number) => {
    if (isAnyUploading) return false;
    if (n === 2) return isPetCategory ? Boolean(sizeId) : true;
    if (n === 3) {
      if (!isPetCategory) return true;
      if (whatsappGuestMode || skipPhotosForNow) return true;
      return Boolean(photos.front && photos.leftSide && photos.rightSide && photos.tail);
    }
    if (n === 4) {
      return (
        name.trim().length > 0 &&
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
      const msg = "Please accept the DIKOR Terms & Conditions and Return & Refund Policy before placing your order.";
      setTermsError(msg);
      setError(msg);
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
    if (isPetCategory && !skipPhotosForNow && !whatsappGuestMode && missingRequiredSlots.length > 0) {
      setError(`Please upload all 4 required pet angles: ${missingRequiredSlots.join(", ")}.`);
      setStep(3);
      return;
    }

    setBusy(true);

    try {
      const cityLabel = [city.trim(), pincode.trim()].filter(Boolean).join(" ") || "Pan India";
      const photoUrls = allOrderedPhotos.map((p) => p.url).filter(Boolean);
      const photoKeys = allOrderedPhotos.map((p) => p.key).filter((k): k is string => Boolean(k));

      const payload = {
        title: `${name || category} ${category === "Dogs" ? "dog miniature" : category === "Cats" ? "cat miniature" : "custom gift"}`.trim().slice(0, 80),
        category: catalogKeyToStoreCategory(category),
        description: [tagText ? `Personalised name: ${tagText}` : null, notes.trim() || null]
          .filter(Boolean)
          .join("\n"),
        photos: photoUrls,
        photoKeys,
        price: price ?? 0,
        size: sizeLabel,
        city: cityLabel,
        customerName: ownerName.trim(),
        customerPhone: ownerPhone.trim() || undefined,
        customerEmail: ownerEmail.trim() || undefined,
        subjectName: name.trim() || undefined,
        tagText: tagText.trim() || undefined,
        advancePct: 75,
      };

      const res = await api<{ order: { id: string; trackingToken: string } }>("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setOrderConfirmed(res.order);
      await clearDraft();
      try {
        window.localStorage.removeItem(BUILDER_FLAGS_KEY);
      } catch {
        // ignore
      }
      setRestoredFromDraft(false);

      if (payMethod === "razorpay" && split) {
        const payResult = await startRazorpayCheckout({
          amountPaise: Math.round(split.advance * 100),
          currency: "INR",
          receipt: `${res.order.id}_advance`,
          description: `DIKOR 75% Advance: ${payload.title}`,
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
        const photoShareLine =
          allOrderedPhotos.length === 0
            ? "\nPhotos: Sharing 4 pet photos here in WhatsApp chat."
            : "";
        const waMsg = `Hi DIKOR Studio! Order #${res.order.id} (${category} · ${sizeLabel}).\nPersonalised name: ${tagText || name || "None"}\nCustomer: ${ownerName}\nPhone: ${ownerPhone}${photoShareLine}\nTracking: ${window.location.origin}/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}`;
        window.open(whatsappOrderLink(waMsg), "_blank", "noopener,noreferrer");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setBusy(false);
    }
  };

  if (orderConfirmed) {
    return (
      <div className="rounded-sm border border-[#1C1917]/15 bg-white p-6 text-center sm:p-8 md:p-12">
        <span className="inline-block rounded-sm border border-emerald-700/30 bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
          Order Reserved
        </span>
        <h3 className="mt-3 font-display text-3xl text-[#1C1917] sm:text-4xl">
          Order #{orderConfirmed.id} Created
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm text-[#57534E]">
          {me
            ? price
              ? allOrderedPhotos.length === 0 && isPetCategory
                ? "Your custom PLA keepsake is logged. Pay the 75% advance to reserve your sculpting slot, then upload your 4 pet photos on your order page."
                : "Your custom PLA keepsake is logged. Pay the 75% advance to reserve your sculpting slot."
              : "Your Gifting request is logged. Confirm your custom design and price with our studio on WhatsApp."
            : "Your custom keepsake is logged. Send your 4 pet photos on WhatsApp below or sign in with the same email to track every stage."}
        </p>

        {error && (
          <p role="alert" className="mx-auto mt-4 max-w-md border-l-2 border-[#1C1917] bg-[#F3ECE1] px-4 py-3 text-sm text-[#1C1917]">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap">
          {me && split && (
            <>
              <RazorpayCheckoutButton
                label={
                  paymentSuccess
                    ? "Payment Verified! Redirecting..."
                    : busy
                      ? "Opening Razorpay..."
                      : `Pay 75% Advance (${inr(split.advance)}) via Razorpay`
                }
                disabled={busy || paymentSuccess}
                amountPaise={Math.round(split.advance * 100)}
                currency="INR"
                receipt={`${orderConfirmed.id}_advance`}
                description={`DIKOR 75% Advance: #${orderConfirmed.id}`}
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
                {allOrderedPhotos.length === 0 && isPetCategory ? "View Order & Upload Photos" : "View Order"}
              </Link>
            </>
          )}
          {!me && (
            <Link
              href={`/auth?next=${encodeURIComponent(`/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}`)}`}
            >
              <GoldButton>Sign in to track</GoldButton>
            </Link>
          )}
          <a
            href={whatsappOrderLink(
              `Hi DIKOR! Order #${orderConfirmed.id} is placed (${category} · ${sizeLabel}).${
                allOrderedPhotos.length === 0 ? " Sharing 4 pet photos here." : ""
              }`
            )}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917]/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            {allOrderedPhotos.length === 0 ? "Send Photos on WhatsApp" : "Chat on WhatsApp"}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      id="order-builder"
      className={`rounded-sm border border-[#1C1917]/15 bg-white ${compact ? "p-5" : "p-5 sm:p-6 md:p-10"}`}
    >
      {/* Restored draft banner */}
      {restoredFromDraft && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] px-4 py-3 text-xs">
          <p className="font-medium text-[#1C1917]">
            {allOrderedPhotos.length > 0
              ? "Your saved draft and uploaded photos were restored."
              : "Your saved order draft was restored."}
          </p>
          <button
            type="button"
            onClick={handleResetDraft}
            className="min-h-[44px] cursor-pointer px-2 font-bold uppercase tracking-wider text-[#96555F] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
          >
            Start fresh
          </button>
        </div>
      )}

      {/* Non-jumping step header */}
      <ol className="mb-8 grid grid-cols-5 gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] sm:gap-2 sm:text-xs">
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
                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-sm border px-1.5 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] sm:px-2.5 ${
                  done
                    ? "cursor-pointer border-[#9E7B34] bg-[#9E7B34]/15 text-[#1C1917]"
                    : cur
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                      : "cursor-not-allowed border-[#1C1917]/15 bg-[#FAF5EC]/50 text-[#57534E]"
                }`}
              >
                {done ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-gold-dark" aria-hidden />
                ) : (
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                )}
                <span className="hidden truncate sm:inline">{label}</span>
                <span className="sm:hidden">{n}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {error && (
        <p className="mb-5 border-l-2 border-charcoal bg-cream-dark px-4 py-3 text-sm text-charcoal">
          {error}
        </p>
      )}

      {/* STEP 1: Category (Dogs, Cats, Gifting) */}
      {step === 1 && (
        <div>
          <h3 className="font-display text-2xl text-charcoal sm:text-3xl">Choose what we craft</h3>
          <p className="mt-1 text-sm text-charcoal-muted">
            PLA 3D printed and hand-painted in Jalandhar. Free personalised name included.
          </p>
          <div className="mt-5 grid gap-3">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => handleCategorySelect(c.key)}
                className={`flex min-h-[88px] w-full cursor-pointer items-center gap-4 rounded-sm border-2 p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                  category === c.key
                    ? "border-[#1C1917] bg-[#FAF5EC]"
                    : "border-[#1C1917]/10 bg-[#FAF5EC]/40 hover:border-[#1C1917]/40"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.image}
                  alt={c.key}
                  className="h-16 w-16 shrink-0 rounded-sm bg-[#F3ECE1] object-contain p-1 sm:h-20 sm:w-20"
                  loading="lazy"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-charcoal">{c.key}</span>
                  <span className="block text-sm text-charcoal-muted">{c.tagline}</span>
                </span>
                <span className="shrink-0 text-right text-sm font-bold text-gold-dark">
                  {c.priceConfirmed ? (
                    <>
                      <span className="block">5&quot; ₹2,600</span>
                      <span className="block">6&quot; ₹3,300</span>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-charcoal-muted">Price on WhatsApp</span>
                  )}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-charcoal-muted">
            * Display base sold separately under Gifting. Ships in insured cushioned packaging.
          </p>
          <div className="mt-6 flex justify-end">
            <GoldButton onClick={() => setStep(2)}>Continue</GoldButton>
          </div>
        </div>
      )}

      {/* STEP 2: Scale */}
      {step === 2 && (
        <div>
          <h3 className="font-display text-2xl text-charcoal sm:text-3xl">
            {isPetCategory ? "Pick a fixed scale" : "Custom Gifting & Display Base sizing"}
          </h3>
          <p className="mt-1 text-sm text-charcoal-muted">
            Free personalised name included. Delivery in {DELIVERY_WINDOW_TEXT} (8 days studio craft + courier transit).
          </p>
          <div className="mt-5">
            {isPetCategory ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {sizeOptions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSizeId(s.id);
                      pushConfig(category, s.label, inr(s.price));
                    }}
                    className={`flex h-full min-h-[168px] cursor-pointer flex-col justify-between rounded-sm border-2 p-5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] ${
                      sizeId === s.id
                        ? "border-[#1C1917] bg-[#FAF5EC]"
                        : "border-[#1C1917]/10 bg-[#FAF5EC]/40 hover:border-[#1C1917]/40"
                    }`}
                  >
                    <div>
                      <div className="flex w-full items-baseline justify-between gap-2">
                        <span className="font-display text-2xl text-charcoal">{s.shortLabel}</span>
                        <span className="font-display text-2xl text-gold-dark">{inr(s.price)}</span>
                      </div>
                      <div className="my-3 flex items-center gap-2">
                        <div className={`h-2 bg-charcoal ${s.sizeInches === 5 ? "w-20" : "w-28"}`} />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">
                          {s.sizeInches} in height
                        </span>
                      </div>
                    </div>
                    <span className="text-xs leading-relaxed text-charcoal-muted">{s.detail}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="border-2 border-charcoal bg-cream p-5">
                <p className="font-semibold text-charcoal">Custom Gifting &amp; Display Base Quote</p>
                <p className="mt-1 text-sm leading-relaxed text-charcoal-muted">
                  Order a custom 3D gift, name keepsake, or standalone Display Base pedestal for a 5-inch or 6-inch pet miniature. We confirm sizing and pricing personally on WhatsApp before any payment.
                </p>
                <a
                  href={whatsappOrderLink(waDisplayBaseSummary())}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden />
                  Quote Display Base on WhatsApp
                </a>
              </div>
            )}
          </div>
          {isPetCategory && (
            <p className="mt-3 text-xs text-charcoal-muted">
              * Base sold separately under Gifting.{" "}
              <a
                href={whatsappOrderLink(waDisplayBaseSummary())}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-rosegold-dark underline"
              >
                Request Display Base quote on WhatsApp
              </a>
            </p>
          )}
          <div className="mt-6 flex justify-between gap-3">
            <GhostButton onClick={() => setStep(1)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(2)} onClick={() => setStep(3)}>
              Continue
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 3: Authenticated Upload vs Guest WhatsApp Flow */}
      {step === 3 && (
        <div>
          <h3 className="font-display text-2xl text-[#1C1917] sm:text-3xl">
            {isPetCategory ? "Share your 4 craft angles" : "Reference inspiration or sketches (optional)"}
          </h3>
          <p className="mt-1 text-sm text-[#57534E]">
            {isPetCategory
              ? "All 4 angles help our Jalandhar sculptors match ear set, coat patches, stance, and tail carriage."
              : "Signed-in accounts can upload sketches online, or continue as a WhatsApp guest and share photos directly in chat."}
          </p>

          {loading ? (
            <div className="mt-5 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC] p-6 text-sm text-[#57534E]">
              Checking sign-in status...
            </div>
          ) : me !== null ? (
            <>
              {isPetCategory && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {skipPhotosForNow
                        ? "Photos skipped for now (upload after ordering)"
                        : "Signed in: upload 4 photos now, or pay first and upload later"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#57534E]">
                      {skipPhotosForNow
                        ? "Complete your order and 75% advance now, then upload your 4 pet photos inside your order page (/dashboard/orders/[id])."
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

              {isPetCategory && skipPhotosForNow ? (
                <div className="mt-4 rounded-sm border border-[#1C1917]/15 bg-white p-5">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7B34]" aria-hidden />
                    <div>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        Post-order photo upload enabled
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                        You can finish your order details, accept our policies, and pay the 75% advance now. Once confirmed, upload all 4 pet angles from your order page whenever your photos are ready.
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
                  {isPetCategory && (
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

                  {/* Optional Additional Angles */}
                  <div className="mt-5 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#1C1917]">
                          {isPetCategory ? "Optional Additional Angles" : "Reference Photos"}
                        </p>
                        <p className="text-xs text-[#57534E]">
                          Collar details, paw pads, top-down markings, or gift sketches (up to 4 extra photos, 75 MB max each).
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(uploadingSlots.extras) || photos.extras.length >= 4}
                        onClick={() => extraInputRef.current?.click()}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Plus className="h-4 w-4" aria-hidden />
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
                          <div key={extra.id} className="relative rounded-sm border border-[#1C1917]/15 bg-white p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={extra.url}
                              alt={`Extra angle ${idx + 1}`}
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
                              className="mt-1.5 flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-sm border border-red-200 text-xs font-semibold text-red-700 hover:border-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {isPetCategory && missingRequiredSlots.length > 0 && (
                    <p className="mt-3 text-xs font-medium text-[#96555F]">
                      Still needed before next step: {missingRequiredSlots.join(", ")}. Or toggle &quot;Skip photos for now &amp; upload after order&quot; above.
                    </p>
                  )}
                </>
              )}
            </>
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {/* Option 1: Sign In to Upload Photos Online */}
              <div className="flex min-w-0 flex-col justify-between rounded-sm border-2 border-[#1C1917] bg-[#FAF5EC] p-5">
                <div>
                  <span className="inline-block rounded-sm border border-[#9E7B34]/50 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7C6510]">
                    Option 1 · Online Upload
                  </span>
                  <h4 className="mt-2.5 font-display text-xl text-[#1C1917]">
                    Upload Photos Online (Sign In)
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                    Sign in via Email OTP right here or Continue with Google to unlock the 4 craft angle uploaders without losing your selected category or scale.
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
                  <span className="inline-block rounded-sm border border-[#B76E79]/40 bg-[#F7E8E4] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#96555F]">
                    Option 2 · No Login Needed
                  </span>
                  <h4 className="mt-2.5 font-display text-xl text-[#1C1917]">
                    Continue as WhatsApp Guest
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                    Skip website login and online photo uploads. Fill in your delivery details now and send your 4 pet photos directly in our WhatsApp chat (+91 98780 70123) right after submitting.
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
                    <MessageCircle className="h-4 w-4 text-[#96555F]" aria-hidden />
                    Continue as WhatsApp Guest (No Login Needed)
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-between gap-3">
            <GhostButton onClick={() => setStep(2)}>Back</GhostButton>
            {(me !== null || !isPetCategory || whatsappGuestMode) && (
              <GoldButton disabled={!canContinue(3)} onClick={() => setStep(4)}>
                {isAnyUploading ? "Uploading..." : "Continue"}
              </GoldButton>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: Details & PIN-code Arrival Estimator */}
      {step === 4 && (
        <div className="space-y-5">
          <h3 className="font-display text-2xl text-[#1C1917] sm:text-3xl">Keepsake &amp; delivery details</h3>
          {whatsappGuestMode && !me && (
            <div className="rounded-sm border border-[#B76E79]/40 bg-[#F7E8E4] px-4 py-3 text-xs text-[#1C1917]">
              <strong>WhatsApp Guest Mode:</strong> Complete your details below, then share your 4 pet photos directly in our WhatsApp chat after submitting.
            </div>
          )}
          {skipPhotosForNow && me && isPetCategory && (
            <div className="rounded-sm border border-[#9E7B34]/40 bg-[#FAF5EC] px-4 py-3 text-xs text-[#1C1917]">
              <strong>Upload Photos After Order:</strong> Reserve your sculpting slot now and upload your 4 pet photos inside your order page after checkout.
            </div>
          )}
          <Field label={category === "Gifting" ? "Gift / Occasion Name *" : "Pet Name *"}>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={category === "Gifting" ? "e.g. Anniversary Name Sign" : "e.g. Bruno"}
              maxLength={60}
            />
          </Field>
          <Field
            label="Free Personalised Name Text"
            hint="Included free of charge with your keepsake. Display base sold separately under Gifting."
          >
            <input
              className={inputCls}
              value={tagText}
              onChange={(e) => setTagText(e.target.value)}
              placeholder="e.g. Bruno · Forever Loved"
              maxLength={40}
            />
          </Field>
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
            <Field label="Email Address *" hint="Used for Email OTP login, order updates & 360° video alerts.">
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
            <div className="border border-charcoal/15 bg-cream/70 p-4 text-xs">
              <p className="font-bold uppercase tracking-[0.14em] text-gold-dark">
                Estimated Delivery for PIN {deliveryEta.pincode}
              </p>
              <p className="mt-1 text-charcoal">
                <strong>{deliveryEta.totalMinDays}-{deliveryEta.totalMaxDays} days total</strong> ({deliveryEta.dispatchDays} days studio dispatch + {deliveryEta.transitMinDays}-{deliveryEta.transitMaxDays} days courier to {deliveryEta.regionLabel}). Expected window: <strong>{deliveryEta.deliveryWindowLabel}</strong>.
              </p>
            </div>
          )}

          <Field label="Studio Notes (markings, collar, custom instructions)">
            <textarea
              className={`${inputCls} min-h-24`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. white chest patch, sitting pose, red collar"
              maxLength={1000}
            />
          </Field>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-charcoal/10 pt-4 text-xs">
            <span className="text-charcoal-muted">* Display base sold separately under Gifting.</span>
            <a
              href={whatsappOrderLink(waDisplayBaseSummary())}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 font-semibold text-[#96555F] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden />
              Ask for Display Base quote on WhatsApp
            </a>
          </div>

          <div className="flex justify-between gap-3 pt-1">
            <GhostButton onClick={() => setStep(3)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(4)} onClick={() => setStep(5)}>
              Review &amp; Reserve
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 5: Review, Terms Acceptance, Guest Continuity & Fast Razorpay Checkout */}
      {step === 5 && (
        <div>
          <h3 className="font-display text-2xl text-[#1C1917] sm:text-3xl">Review &amp; confirm</h3>
          <div className="mt-5 space-y-3 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC]/70 p-5 text-sm">
            <p className="flex justify-between gap-4">
              <span className="text-[#57534E]">Item</span>
              <span className="text-right font-semibold text-[#1C1917]">
                {category} · {sizeLabel}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-[#57534E]">Craft finish</span>
              <span className="text-right font-medium text-[#1C1917]">
                PLA 3D print + hand-painted
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-[#57534E]">Subject</span>
              <span className="text-right font-semibold text-[#1C1917]">
                {name}
                {tagText ? ` · Name: "${tagText}"` : " · Free name included"}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-[#57534E]">Photos</span>
              <span className="text-right font-semibold text-[#1C1917]">
                {allOrderedPhotos.length > 0
                  ? `${allOrderedPhotos.length} uploaded`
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
            <div className="border-t border-[#1C1917]/10 pt-3">
              {price ? (
                <>
                  <p className="flex justify-between text-base">
                    <span className="font-semibold text-[#1C1917]">Total</span>
                    <span className="font-display text-2xl text-[#1C1917]">{inr(price)}</span>
                  </p>
                  {loading ? (
                    <p className="mt-1 text-xs text-[#57534E]">Checking account status...</p>
                  ) : me && split ? (
                    <>
                      <p className="mt-2 rounded-sm bg-[#9E7B34]/15 px-3 py-2 text-xs font-semibold text-[#6D5218]">
                        Pay {inr(split.advance)} now (75% advance), {inr(split.balance)} after 360° video approval
                      </p>
                      <p className="mt-2 text-xs text-[#57534E]">
                        Free personalised name, insured cushioned packaging, and 360° video sign-off included. * Base sold separately under Gifting.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 rounded-sm bg-[#F3ECE1] px-3 py-2 text-xs font-semibold text-[#1C1917]">
                      Sign in via Email OTP or Google to pay online via Razorpay, or send on WhatsApp as a guest.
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
                  ? "border-red-600 bg-red-50/70 text-[#1C1917]"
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
                  className="font-semibold text-[#96555F] underline underline-offset-2 hover:text-[#1C1917]"
                >
                  Terms &amp; Conditions
                </Link>{" "}
                and{" "}
                <Link
                  href="/return-refund-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="font-semibold text-[#96555F] underline underline-offset-2 hover:text-[#1C1917]"
                >
                  Return &amp; Refund Policy
                </Link>
                , and confirm Display Bases are sold separately under Gifting.
              </span>
            </label>
            {termsError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-red-700">
                {termsError}
              </p>
            )}
          </div>

          {price ? (
            loading ? (
              <p className="mt-5 text-sm text-[#57534E]">Checking account status...</p>
            ) : me ? (
              <div className="mt-6 space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <GoldButton disabled={busy} className="flex-1" onClick={() => handleCreateOrder("razorpay")}>
                    {busy ? "Reserving..." : `Pay 75% Advance (${inr(split!.advance)}) via Razorpay`}
                  </GoldButton>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-sm border border-[#1C1917]/25 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-[#1C1917] transition hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    Order via WhatsApp
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-sm border border-[#1C1917]/15 bg-[#FAF5EC] p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#9E7B34]" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-[#1C1917]">
                      Quick sign-in to pay 75% advance ({inr(split!.advance)})
                    </p>
                    <p className="mt-1 text-xs text-[#57534E]">
                      Your order details and photos are saved automatically. Verify via Email OTP or Google right here, or submit as a WhatsApp guest below.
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
                    <MessageCircle className="h-4 w-4" aria-hidden />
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
                <MessageCircle className="h-4 w-4" aria-hidden />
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
                className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center text-xs font-semibold text-[#96555F] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
              >
                Or open WhatsApp directly with pre-filled summary
              </a>
            </div>
          )}

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="min-h-[44px] cursor-pointer px-4 text-sm text-[#57534E] underline hover:text-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9E7B34]"
            >
              Edit details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
