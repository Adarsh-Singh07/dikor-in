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
  } catch {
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
  } catch {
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
            <div className="aspect-[4/3] w-full overflow-hidden border border-charcoal/10 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-charcoal/20 bg-white px-3 text-xs font-semibold text-charcoal transition hover:border-charcoal disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden />
                Replace
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={onRemove}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-red-200 bg-white px-3 text-xs font-semibold text-red-700 transition hover:border-red-500 disabled:opacity-50"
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
            className="flex min-h-[124px] w-full flex-col items-center justify-center border-2 border-dashed border-gold/55 bg-white/80 p-4 text-center transition hover:border-rosegold disabled:opacity-60"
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

  // Inline Email OTP state for Step 5 guest continuity
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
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
        setStep(isResume ? 5 : draft.step);
        setOtpEmail(draft.ownerEmail || "");
        if (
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

  // Pre-fill ownerEmail and ownerName cleanly from authenticated user
  useEffect(() => {
    if (!me) return;
    setOwnerName((prev) => prev || me.name || "");
    setOwnerEmail((prev) => prev || me.email || "");
  }, [me]);

  // Keep OTP email aligned with ownerEmail until edited
  useEffect(() => {
    if (ownerEmail && !otpEmail) {
      setOtpEmail(ownerEmail);
    }
  }, [ownerEmail, otpEmail]);

  // Persist draft automatically
  const persistCurrentDraft = useCallback(async () => {
    if (!hydrated || orderConfirmed) return;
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
      setError(err instanceof Error ? err.message : "Could not upload photo");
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
      setError(err instanceof Error ? err.message : "Could not upload extra photos");
    } finally {
      setUploadingSlots((prev) => ({ ...prev, extras: false }));
    }
  };

  const handleResetDraft = async () => {
    await clearDraft();
    setCategory("Dogs");
    setSizeId("dog-5");
    setPhotos(createEmptyDraftPhotos());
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
      `- Photos ready: ${allOrderedPhotos.length || "4"} angle photos`,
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
      setOtpMessage("Signed in! You can now complete payment below.");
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
    if (isPetCategory && missingRequiredSlots.length > 0) {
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
        const waMsg = `Hi DIKOR Studio! Order #${res.order.id} (${category} · ${sizeLabel}).\nPersonalised name: ${tagText || name || "None"}\nCustomer: ${ownerName}\nPhone: ${ownerPhone}\nTracking: ${window.location.origin}/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}`;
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
      <div className="border border-charcoal/15 bg-white p-6 text-center sm:p-8 md:p-12">
        <span className="inline-block border border-emerald-700/30 bg-emerald-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
          Order Reserved
        </span>
        <h3 className="mt-3 font-display text-3xl text-charcoal sm:text-4xl">
          Order #{orderConfirmed.id} Created
        </h3>
        <p className="mx-auto mt-3 max-w-md text-sm text-charcoal-muted">
          {me
            ? price
              ? "Your custom PLA keepsake is logged. Pay the 75% advance to reserve your sculpting slot."
              : "Your Gifting request is logged. Confirm your custom design and price with our studio on WhatsApp."
            : "Your custom keepsake is logged. Sign in with the same email to track every stage."}
        </p>

        {error && (
          <p className="mx-auto mt-4 max-w-md border-l-2 border-charcoal bg-cream-dark px-4 py-3 text-sm text-charcoal">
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
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
              >
                View Order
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
              `Hi DIKOR! Order #${orderConfirmed.id} is placed (${category} · ${sizeLabel}).`
            )}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-charcoal/20 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            Chat on WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      id="order-builder"
      className={`border border-charcoal/15 bg-white ${compact ? "p-5" : "p-5 sm:p-6 md:p-10"}`}
    >
      {/* Restored draft banner */}
      {restoredFromDraft && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-cream px-4 py-3 text-xs">
          <p className="font-medium text-charcoal">
            Your saved draft and uploaded photos were restored.
          </p>
          <button
            type="button"
            onClick={handleResetDraft}
            className="min-h-[44px] px-2 font-bold uppercase tracking-wider text-rosegold-dark underline"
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
                className={`flex min-h-[44px] w-full items-center justify-center gap-1.5 border px-1.5 py-2 transition sm:px-2.5 ${
                  done
                    ? "border-gold bg-gold/15 text-charcoal cursor-pointer"
                    : cur
                      ? "border-charcoal bg-charcoal text-cream"
                      : "border-charcoal/15 bg-cream/50 text-charcoal-muted cursor-default"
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
                className={`flex min-h-[88px] w-full items-center gap-4 border-2 p-3 text-left transition ${
                  category === c.key
                    ? "border-charcoal bg-cream"
                    : "border-charcoal/10 bg-cream/40 hover:border-charcoal/40"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.image}
                  alt={c.key}
                  className="h-16 w-16 shrink-0 object-cover sm:h-20 sm:w-20"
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
            * Display base sold separately under Gifting. Ships in insured cushioned packaging (no wooden box).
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
                    className={`flex h-full min-h-[168px] flex-col justify-between border-2 p-5 text-left transition ${
                      sizeId === s.id
                        ? "border-charcoal bg-cream"
                        : "border-charcoal/10 bg-cream/40 hover:border-charcoal/40"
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
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-charcoal/25 bg-white px-5 py-2 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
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

      {/* STEP 3: 4 Mandatory Craft Angles + Optional Extras */}
      {step === 3 && (
        <div>
          <h3 className="font-display text-2xl text-charcoal sm:text-3xl">
            {isPetCategory ? "Upload 4 required craft angles" : "Share inspiration or sketches (optional)"}
          </h3>
          <p className="mt-1 text-sm text-charcoal-muted">
            {isPetCategory
              ? "All 4 angles help our Jalandhar sculptors match ear set, coat patches, stance, and tail carriage."
              : "Upload reference photos or sketches if you have them, or continue directly to your gift note."}
          </p>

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
          <div className="mt-5 border border-charcoal/15 bg-cream/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-charcoal">
                  {isPetCategory ? "Optional Additional Angles" : "Reference Photos"}
                </p>
                <p className="text-xs text-charcoal-muted">
                  Collar details, paw pads, top-down markings, or gift sketches (up to 4 extra photos, 75 MB max each).
                </p>
              </div>
              <button
                type="button"
                disabled={Boolean(uploadingSlots.extras) || photos.extras.length >= 4}
                onClick={() => extraInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 border border-charcoal/25 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition hover:border-charcoal disabled:opacity-50"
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
                  <div key={extra.id} className="relative border border-charcoal/15 bg-white p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={extra.url}
                      alt={`Extra angle ${idx + 1}`}
                      className="aspect-square w-full object-cover"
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
                      className="mt-1.5 flex min-h-[44px] w-full items-center justify-center border border-red-200 text-xs font-semibold text-red-700 hover:border-red-500"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {isPetCategory && missingRequiredSlots.length > 0 && (
            <p className="mt-3 text-xs font-medium text-rosegold-dark">
              Still needed before next step: {missingRequiredSlots.join(", ")}.
            </p>
          )}

          <div className="mt-6 flex justify-between gap-3">
            <GhostButton onClick={() => setStep(2)}>Back</GhostButton>
            <GoldButton disabled={!canContinue(3)} onClick={() => setStep(4)}>
              {isAnyUploading ? "Uploading..." : "Continue"}
            </GoldButton>
          </div>
        </div>
      )}

      {/* STEP 4: Details & PIN-code Arrival Estimator */}
      {step === 4 && (
        <div className="space-y-5">
          <h3 className="font-display text-2xl text-charcoal sm:text-3xl">Keepsake &amp; delivery details</h3>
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
              className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-rosegold-dark underline"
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

      {/* STEP 5: Review, Guest Continuity & Fast Razorpay Checkout */}
      {step === 5 && (
        <div>
          <h3 className="font-display text-2xl text-charcoal sm:text-3xl">Review &amp; confirm</h3>
          <div className="mt-5 space-y-3 border border-charcoal/15 bg-cream/60 p-5 text-sm">
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Item</span>
              <span className="text-right font-semibold text-charcoal">
                {category} · {sizeLabel}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Craft finish</span>
              <span className="text-right font-medium text-charcoal">
                PLA 3D print + hand-painted
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Subject</span>
              <span className="text-right font-semibold text-charcoal">
                {name}
                {tagText ? ` · Name: "${tagText}"` : " · Free name included"}
              </span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Photos</span>
              <span className="font-semibold text-charcoal">{allOrderedPhotos.length} uploaded</span>
            </p>
            <p className="flex justify-between gap-4">
              <span className="text-charcoal-muted">Expected delivery</span>
              <span className="text-right font-semibold text-charcoal">
                {deliveryEta
                  ? `${deliveryEta.totalMinDays}-${deliveryEta.totalMaxDays} days (${deliveryEta.deliveryWindowLabel})`
                  : DELIVERY_WINDOW_TEXT}
              </span>
            </p>
            <div className="border-t border-charcoal/10 pt-3">
              {price ? (
                <>
                  <p className="flex justify-between text-base">
                    <span className="font-semibold text-charcoal">Total</span>
                    <span className="font-display text-2xl text-charcoal">{inr(price)}</span>
                  </p>
                  {loading ? (
                    <p className="mt-1 text-xs text-charcoal-muted">Checking account status...</p>
                  ) : me && split ? (
                    <>
                      <p className="mt-2 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold-dark">
                        Pay {inr(split.advance)} now (75% advance), {inr(split.balance)} after 360° video approval
                      </p>
                      <p className="mt-2 text-xs text-charcoal-muted">
                        Free personalised name, insured cushioned packaging (no wooden box), and 360° video sign-off included. * Base sold separately under Gifting.
                      </p>
                    </>
                  ) : (
                    <p className="mt-2 bg-cream-dark px-3 py-2 text-xs font-semibold text-charcoal-soft">
                      Sign in via Email OTP or Google to pay online via Razorpay, or send on WhatsApp.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-charcoal-muted">
                  Custom Gifting &amp; Display Base prices are confirmed directly with you on WhatsApp with zero payment until you confirm your design.
                </p>
              )}
            </div>
          </div>

          {price ? (
            loading ? (
              <p className="mt-5 text-sm text-charcoal-muted">Checking account status...</p>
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
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-charcoal/25 bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rosegold-dark"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    Order via WhatsApp
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-6 border border-charcoal/15 bg-cream p-5">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold text-charcoal">
                      Quick sign-in to pay 75% advance ({inr(split!.advance)})
                    </p>
                    <p className="mt-1 text-xs text-charcoal-muted">
                      Your 4 photos and order details are saved automatically. Verify via Email OTP right here or use Google Sign-In and return directly to this checkout step.
                    </p>
                  </div>
                </div>

                {/* Inline Email OTP flow */}
                <div className="mt-4 border-t border-charcoal/10 pt-4">
                  {otpError && (
                    <p className="mb-3 border-l-2 border-red-700 bg-red-50 px-3 py-2 text-xs text-red-800">
                      {otpError}
                    </p>
                  )}
                  {otpMessage && (
                    <p className="mb-3 border-l-2 border-emerald-700 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      {otpMessage}
                    </p>
                  )}

                  {!otpSent ? (
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="email"
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                        placeholder="Enter email for 6-digit OTP"
                        className="min-h-[44px] flex-1 border border-charcoal/20 bg-white px-3.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:border-charcoal focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={otpBusy}
                        onClick={handleRequestInlineOtp}
                        className="min-h-[44px] shrink-0 rounded-full bg-charcoal px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-cream transition hover:bg-black disabled:opacity-50"
                      >
                        {otpBusy ? "Sending..." : "Send Email OTP"}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="Enter 6-digit OTP"
                        className="min-h-[44px] flex-1 border border-charcoal/20 bg-white px-3.5 text-sm tracking-widest text-charcoal placeholder:text-charcoal-muted/60 focus:border-charcoal focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={otpBusy}
                        onClick={handleVerifyInlineOtp}
                        className="min-h-[44px] shrink-0 rounded-full bg-charcoal px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-cream transition hover:bg-black disabled:opacity-50"
                      >
                        {otpBusy ? "Verifying..." : "Verify & Pay"}
                      </button>
                      <button
                        type="button"
                        disabled={otpBusy}
                        onClick={() => {
                          setOtpSent(false);
                          setOtpCode("");
                          setOtpError("");
                        }}
                        className="min-h-[44px] px-3 text-xs font-semibold text-charcoal-muted underline"
                      >
                        Change email
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-charcoal/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <Link
                    href={`/auth?next=${encodeURIComponent("/order?resume=1#order-builder")}`}
                    onClick={() => {
                      void persistCurrentDraft();
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-charcoal px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-cream transition hover:bg-black"
                  >
                    Sign in via Email OTP or Google to Pay
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCreateOrder("whatsapp")}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-charcoal/25 bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-charcoal hover:border-charcoal"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden />
                    Send on WhatsApp as Guest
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
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-charcoal px-7 py-3.5 text-sm font-semibold uppercase tracking-[0.14em] text-cream transition hover:bg-black disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
                {busy ? "Creating quote request..." : "Save & Confirm on WhatsApp"}
              </button>
              <a
                href={whatsappOrderLink(waSummary())}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] w-full items-center justify-center text-xs font-semibold text-rosegold-dark underline"
              >
                Or open WhatsApp directly with pre-filled summary
              </a>
            </div>
          )}

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="min-h-[44px] px-4 text-sm text-charcoal-muted underline"
            >
              Edit details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
