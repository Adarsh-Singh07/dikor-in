"use client";

import BaseNote from "@/components/BaseNote";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, FileText, Layers, Ruler, ShieldCheck, Check } from "lucide-react";
import PhotoPicker from "./PhotoPicker";
import { productPrice } from "@/lib/catalog";
import { useAuth, api } from "@/lib/client";
import { supabase } from "@/lib/supabase";
import { prefetchRazorpayCheckout, startRazorpayCheckout } from "@/lib/razorpay-client";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import { GoldButton, GhostButton, Field, inputCls } from "@/components/ui";
import { inr, whatsappOrderLink } from "@/lib/catalog";
import { estimateDeliveryByPincode } from "@/lib/pincode";
import {
  clearDraft,
  createEmptyDraftPhotos,
  loadDraft,
  saveDraft,
  type DraftCartItem,
  type DraftPhotoItem,
  type DraftPhotos,
} from "@/lib/draft-store";
import type { DBProduct, DBProductSize } from "@/lib/db";
import type { OrderItem } from "@/lib/types";

export interface BuilderSummary {
  category: string;
  size: string;
  price: string;
}

type OrderCategory = "Dogs" | "Cats" | "Gifting";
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

const BUILDER_FLAGS_KEY = "dikor_order_builder_flags_v1";

const FALLBACK_PRODUCTS: DBProduct[] = [
  {
    id: "prod_dogs",
    title: "Custom Dog Miniature",
    category: "Dogs",
    tagline: "PLA 3D print + hand-painted, free name included",
    description: "Hand-painted dog keepsake crafted from 4 clear phone photos.",
    imageUrl: "/images/hero-dog.webp",
    basePrice: 2600,
    advancePct: 100,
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
    description: "Lifelike feline keepsake sculpted to match coat patterns and ear tilt.",
    imageUrl: "/images/cat-figurine-card.jpg",
    basePrice: 2600,
    advancePct: 100,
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
    advancePct: 100,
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
  return {
    ...raw,
    category: cat,
    tagline: raw.tagline || "",
    description: raw.description || "",
    imageUrl: raw.imageUrl || fallbackImg,
    basePrice: Math.max(0, Math.round(Number(raw.basePrice) || 0)),
    advancePct: 100,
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

const STEP_META = [
  { label: "Product", Icon: Layers },
  { label: "Customise", Icon: Ruler },
  { label: "Photos", Icon: Camera },
  { label: "Details", Icon: FileText },
  { label: "Checkout", Icon: ShieldCheck },
];

export default function OrderBuilder({
  onConfig,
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
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState<OrderCategory>("Dogs");
  const [productId, setProductId] = useState("prod_dogs");
  const [sizeId, setSizeId] = useState("dog-5");
  const [quantity, setQuantity] = useState(1);
  const [cartItems, setCartItems] = useState<DraftCartItem[]>([]);

  const [isAnyUploading, setUploading] = useState(false);
  const tagText = "";
  const [cartNotice, setCartNotice] = useState("");
  const [photos, setPhotos] = useState<DraftPhotos>(() => createEmptyDraftPhotos());
  const [skipPhotosForNow, setSkipPhotosForNow] = useState(false);
  const [whatsappGuestMode, setWhatsappGuestMode] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState("");

  const [name, setName] = useState("");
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
        ? data.products.filter((p) => p && p.id !== "prod_base" && p.isActive !== false).map(normalizeProduct)
        : [];
      if (!list.length) throw new Error("No products available.");
      setProducts(list);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : "Using fallback studio catalog while offline.");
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

      const isResume = params.get("resume") === "1";
      const isViewCart = params.get("view") === "cart" || window.location.hash === "#cart";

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

      if (draft) {
        draft.cartItems = draft.cartItems
          .filter((i) => i.productId !== "prod_base")
          .map((i) => ({ ...i, advancePct: 100, tagText: "" }));
        if (draft.productId === "prod_base") draft.step = 1;
      }
      if (draft && (isResume || (!urlCat && !urlProd))) {
        setCategory(draft.category);
        setProductId(draft.productId || "");
        setSizeId(draft.sizeId);
        setPhotos(draft.photos);
        setCartItems(Array.isArray(draft.cartItems) ? draft.cartItems : []);
        setName(draft.name);
        setQuantity(draft.quantity || 1);
        setOwnerName(draft.ownerName);
        setOwnerEmail(draft.ownerEmail);
        setOwnerPhone(draft.ownerPhone);
        setCity(draft.city);
        setPincode(draft.pincode);
        setNotes(draft.notes);

        setStep(isResume ? draft.step : 1);
        setOtpEmail(draft.ownerEmail || "");

        if (restoredFlags) {
          setSkipPhotosForNow(Boolean(restoredFlags.skipPhotosForNow));
          setWhatsappGuestMode(Boolean(restoredFlags.whatsappGuestMode));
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
          const match = FALLBACK_PRODUCTS.find((p) => p.category === urlCat);
          if (match) {
            setProductId(match.id);
            const defSz = getDefaultSizeForProduct(match);
            setSizeId(defSz ? defSz.id : "");
          }
        }
      }

      if (isViewCart) setStep(1);
      else if (urlProd && urlProd !== "prod_base" && !isResume) {
        setStep(2);
      }
      setHydrated(true);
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
        const defSz = getDefaultSizeForProduct(target);
        setSizeId((prev) => (target.sizes.some((s) => s.id === prev) ? prev : defSz ? defSz.id : ""));
        urlRequestedProductRef.current = null;
        return;
      }
    }

    if (urlRequestedCategoryRef.current && !userPickedProductRef.current) {
      const catTarget = products.find(
        (p) => normalizeOrderCategory(p.category) === urlRequestedCategoryRef.current,
      );
      if (catTarget) {
        setProductId(catTarget.id);
        setCategory(normalizeOrderCategory(catTarget.category));
        const defSz = getDefaultSizeForProduct(catTarget);
        setSizeId((prev) => (catTarget.sizes.some((s) => s.id === prev) ? prev : defSz ? defSz.id : ""));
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
    [selectedProduct],
  );

  const selectedProductSizes = useMemo(
    () => (Array.isArray(selectedProduct.sizes) ? selectedProduct.sizes : []),
    [selectedProduct],
  );

  const selectedSize = useMemo(() => {
    if (selectedProductSizes.length === 0) return null;
    return selectedProductSizes.find((s) => s.id === sizeId) || getDefaultSizeForProduct(selectedProduct);
  }, [selectedProduct, selectedProductSizes, sizeId]);

  const currentUnitPrice = useMemo(
    () => resolveSizePrice(selectedProduct, selectedSize),
    [selectedProduct, selectedSize],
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
      advancePct: 100,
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
    [effectiveItems],
  );

  useEffect(() => {
    if (me) setWhatsappGuestMode(false);
  }, [me]);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!hydrated || catalogLoading) return;
    // Reset scroll after the new step commits, even if the previous page was taller.
    const id = requestAnimationFrame(() => {
      stepHeading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(id);
  }, [hydrated, catalogLoading, step, orderConfirmed]);

  const totalCartUnits = useMemo(
    () => cartItems.reduce((sum, it) => sum + Math.max(1, it.quantity || 1), 0),
    [cartItems],
  );

  const effectiveTotalUnits = useMemo(
    () => effectiveItems.reduce((sum, it) => sum + Math.max(1, it.quantity || 1), 0),
    [effectiveItems],
  );

  const totalPrice = useMemo(
    () =>
      effectiveItems.reduce(
        (sum, it) => sum + Math.max(0, Number(it.unitPrice) || 0) * Math.max(1, Number(it.quantity) || 1),
        0,
      ),
    [effectiveItems],
  );

  const hasQuoteOnlyItems = useMemo(
    () => effectiveItems.some((it) => (Number(it.unitPrice) || 0) <= 0),
    [effectiveItems],
  );

  const chosenAdvancePct = 100;
  const payNow = hasQuoteOnlyItems ? 0 : totalPrice;
  const deliveryEta = useMemo(() => estimateDeliveryByPincode(pincode), [pincode]);

  // Persist draft automatically
  const persistCurrentDraft = useCallback(async () => {
    if (!hydrated || orderConfirmed) return;
    try {
      window.localStorage.setItem(
        BUILDER_FLAGS_KEY,
        JSON.stringify({ skipPhotosForNow, whatsappGuestMode, acceptedTerms }),
      );
    } catch {
      // ignore storage errors
    }
    await saveDraft({
      category,
      quantity,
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
    quantity,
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
  const pushConfig = (c: string, s: string, p: string) => onConfig?.({ category: c, size: s, price: p });

  const handleSelectProduct = (prod: DBProduct) => {
    userPickedProductRef.current = true;
    const normCat = normalizeOrderCategory(prod.category);
    const defSz = getDefaultSizeForProduct(prod);
    const resolvedPrice = resolveSizePrice(prod, defSz);
    setProductId(prod.id);
    setCategory(normCat);
    setSizeId(defSz ? defSz.id : "");

    setError("");
    pushConfig(
      normCat,
      defSz ? defSz.label : prod.title,
      resolvedPrice > 0 ? inr(resolvedPrice) : "Quote on WhatsApp",
    );
  };

  const handleAddToCartAndPickAnother = () => {
    const item = buildCurrentCartItem();
    setCartItems((prev) => [...prev, item]);
    setName("");
    setQuantity(1);
    setNotes("");

    setCartNotice(`Added "${item.title}" (${item.sizeLabel}) to your cart.`);
    setError("");
    setStep(1);
  };

  const handleContinueFromStep2 = () => {
    setError("");
    if (cartItems.length > 0) {
      const item = buildCurrentCartItem();
      setCartItems((prev) => [...prev, item]);
      setName("");
      setQuantity(1);
      setNotes("");

      setCartNotice(`Added "${item.title}" (${item.sizeLabel}) to your cart.`);
    }
    setStep(3);
  };

  const handleSkipAddAndContinueWithCart = () => {
    setError("");

    setStep(3);
  };

  const handleCartQtyDelta = (cartId: string, delta: number) => {
    setCartItems((prev) =>
      prev.map((it) =>
        it.id === cartId ? { ...it, quantity: Math.max(1, Math.min(10, (it.quantity || 1) + delta)) } : it,
      ),
    );
  };

  const handleRemoveCartItem = (id: string) => {
    setCartItems(cartItems.filter((i) => i.id !== id));
    if (cartItems.length === 1 && step > 2) setStep(1);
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
    setCategory(normalizeOrderCategory(firstProd.category));
    setProductId(firstProd.id);
    setSizeId(defSz ? defSz.id : "");
    setQuantity(1);
    setCartItems([]);

    setCartNotice("");
    setPhotos(createEmptyDraftPhotos());
    setSkipPhotosForNow(false);
    setWhatsappGuestMode(false);
    setAcceptedTerms(false);
    setTermsError("");
    setName("");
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
        it.notes ? `Notes: ${it.notes}` : null,
      ]
        .filter(Boolean)
        .join(" | ");
      return `${idx + 1}. ${it.title} (${it.category}) - ${it.sizeLabel} x ${it.quantity} = ${lineTotal}${
        extras ? ` [${extras}]` : ""
      }`;
    });
  };

  const phoneOk = /^[6-9]\d{9}$/.test(ownerPhone.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, ""));
  const needsName = selectedProductCategory !== "Gifting" && !name.trim();
  const handleGoogleSignIn = async () => {
    setOtpError("");
    setOtpMessage("");
    setError("");
    await persistCurrentDraft();

    const targetNext = "/order?resume=1";
    try {
      window.localStorage.setItem("dikor_oauth_next", targetNext);
    } catch {
      // ignore
    }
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
          ? "Signed in! You can now upload photos."
          : "Signed in! You can now complete payment below.",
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
      setStep(2);
      return;
    }
    if (!ownerName.trim()) {
      setError("Please provide your full name.");
      setStep(4);
      return;
    }
    if (!phoneOk) {
      setStep(4);
      setError("Enter a valid WhatsApp number.");
      return;
    }
    if (requiresPetPhotos && !skipPhotosForNow && !whatsappGuestMode && !allOrderedPhotos.length) {
      setStep(3);
      setError("Choose photos or share them later.");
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

      const primaryPetItem = effectiveItems.find((it) => it.category === "Dogs" || it.category === "Cats");
      const primaryItem = primaryPetItem || effectiveItems[0];
      const primaryCategory = primaryItem?.category || "Gifting";

      const orderTitle =
        effectiveItems.length === 1
          ? primaryItem.subjectName
            ? `${primaryItem.subjectName} · ${primaryItem.title}`.slice(0, 100)
            : primaryItem.title.slice(0, 100)
          : `${primaryItem.title} + ${effectiveItems.length - 1} more (${effectiveTotalUnits} items)`.slice(
              0,
              100,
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
        source: me ? "web" : "whatsapp",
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
        hasQuoteOnlyItems ? "Please quote my order." : `Total: ${inr(totalPrice)}`,
        `Customer: ${ownerName.trim()}`,
        ownerPhone.trim() ? `Phone: ${ownerPhone.trim()}` : null,
        cityLabel,
        requiresPetPhotos && allOrderedPhotos.length === 0 ? "Photos: I’ll share photos here." : null,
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
          description: `DIKOR payment · ${payload.title}`,
          orderId: res.order.id,
          paymentType: "advance",
          trackingToken: res.order.trackingToken,
          customerName: ownerName.trim(),
          customerEmail: ownerEmail.trim() || null,
          customerPhone: ownerPhone.trim() || null,
        });

        if (payResult.status === "success") {
          setPaymentSuccess(true);
          router.push(`/dashboard/orders/${res.order.id}?token=${res.order.trackingToken}&payment=success`);
        } else {
          setError(payResult.message);
        }
      } else {
        window.location.assign(whatsappOrderLink(snapshotWaLines));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setBusy(false);
    }
  };

  if (orderConfirmed) {
    const track = `/dashboard/orders/${orderConfirmed.id}?token=${encodeURIComponent(orderConfirmed.trackingToken)}`;
    return (
      <section className="space-y-4 rounded-xl bg-white p-5">
        <h2 ref={stepHeading} tabIndex={-1} className="font-display text-2xl">
          Order #{orderConfirmed.id}
        </h2>
        <p className="text-sm">
          {paymentSuccess
            ? "Payment received."
            : busy
              ? "Opening checkout…"
              : orderConfirmed.payNow
                ? "Complete payment to start your order."
                : "Confirm your quote on WhatsApp."}
        </p>
        {error && <p role="alert">{error}</p>}
        {me && !!orderConfirmed.payNow && !paymentSuccess && (
          <RazorpayCheckoutButton
            label={`Pay ${inr(orderConfirmed.payNow)}`}
            disabled={busy || paymentSuccess}
            amountPaise={Math.round(orderConfirmed.payNow * 100)}
            currency="INR"
            receipt={`${orderConfirmed.id}_advance`}
            description={`DIKOR payment · ${orderConfirmed.id}`}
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
                `/dashboard/orders/${orderConfirmed.id}?token=${orderConfirmed.trackingToken}&payment=success`,
              );
            }}
            onCancel={(msg) => setError(msg)}
            onError={(msg) => setError(msg)}
          />
        )}
        <Link href={track} className="block py-3 underline">
          View order
        </Link>
        <a href={whatsappOrderLink(orderConfirmed.waSummaryText)} className="block py-3 underline">
          Continue on WhatsApp
        </a>
      </section>
    );
  }

  const authPanel = (
    <InlineAuthPanel
      idPrefix="signin"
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
      verifyLabel="Verify email"
      onGoogleSignIn={() => void handleGoogleSignIn()}
      onRequestOtp={() => void handleRequestInlineOtp()}
      onVerifyOtp={() => void handleVerifyInlineOtp()}
    />
  );
  const changeStep = (n: number) => {
    setStep(n);
    setError("");
    setCartNotice("");
  };
  const goBack = () => changeStep(step === 3 && cartItems.length ? 1 : step - 1);
  function proceed(add = false) {
    if (step === 1) {
      changeStep(2);
    }
    if (step === 2) {
      if (needsName) {
        setError("Enter your pet’s name.");
        return;
      }
      if (add) handleAddToCartAndPickAnother();
      else handleContinueFromStep2();
    }
    if (step === 3) {
      if (requiresPetPhotos && !allOrderedPhotos.length && !skipPhotosForNow && !whatsappGuestMode) {
        setError(me ? "Choose photos or select Share later." : "Sign in or continue with WhatsApp.");
        return;
      }
      changeStep(4);
    }
    if (step === 4) {
      if (!ownerName.trim() || !phoneOk) {
        setError("Enter your name and a valid Indian WhatsApp number.");
        return;
      }
      if (ownerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail.trim())) {
        setError("Check your email address.");
        return;
      }
      if (pincode && pincode.length !== 6) {
        setError("Enter a six-digit PIN code.");
        return;
      }
      changeStep(5);
    }
  }
  const qty = (count: number, update: (delta: number) => void) => (
    <div className="inline-flex items-center rounded-lg border border-charcoal/20 bg-white text-sm">
      <button
        aria-label="Decrease quantity"
        className="h-11 w-11"
        disabled={count <= 1}
        onClick={() => update(-1)}
      >
        −
      </button>
      <span className="min-w-6 text-center">{count}</span>
      <button
        aria-label="Increase quantity"
        className="h-11 w-11"
        disabled={count >= 10}
        onClick={() => update(1)}
      >
        +
      </button>
    </div>
  );
  if (catalogError)
    return (
      <div role="alert" className="min-h-[75svh] py-8 text-sm">
        Catalogue unavailable.{" "}
        <button className="min-h-11 underline" onClick={fetchLiveProducts}>
          Retry
        </button>
      </div>
    );
  if (!hydrated || catalogLoading)
    return (
      <p className="min-h-[75svh]" role="status">
        Loading your order…
      </p>
    );
  return (
    <div className="order-flow mx-auto flex min-h-[calc(100dvh-4rem-env(safe-area-inset-top))] max-w-3xl flex-col gap-3 break-words md:min-h-[calc(100dvh-6rem)] md:gap-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className={`font-display text-xl sm:text-2xl ${step > 1 ? "max-md:sr-only" : ""}`}>
          Order yours
        </h1>
        {step > 1 && (
          <button
            type="button"
            disabled={busy || isAnyUploading}
            onClick={goBack}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg pr-3 text-sm font-semibold hover:text-rosegold-dark disabled:opacity-50 md:hidden"
          >
            <ArrowLeft size={17} aria-hidden /> Back
          </button>
        )}
        <Link
          href="/size-and-photo-guide?from=order"
          className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-charcoal-soft underline underline-offset-4 hover:text-charcoal"
        >
          Size &amp; photo guide
        </Link>
      </header>
      <div className="flex gap-1" aria-hidden>
        {STEP_META.map((it, i) => (
          <span
            key={it.label}
            className={`h-1 flex-1 rounded-full ${i < step ? "bg-rosegold-dark" : "bg-charcoal/10"}`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 tabIndex={-1} ref={stepHeading} className="font-display text-2xl outline-none">
          <span className="mr-2 font-sans text-xs text-charcoal-muted">{step} / 5</span>
          {STEP_META[step - 1].label}
        </h2>
        {(restoredFromDraft || cartItems.length > 0) && (
          <button
            disabled={busy || isAnyUploading}
            className="min-h-11 shrink-0 text-xs underline"
            onClick={() => {
              if (window.confirm("Clear this draft and cart?")) void handleResetDraft();
            }}
          >
            Start over
          </button>
        )}
      </div>
      {cartNotice && (
        <p role="status" className="text-sm">
          {cartNotice}
        </p>
      )}
      {step === 1 && (
        <>
          {!!cartItems.length && (
            <div id="cart" className="space-y-2 rounded-xl bg-white p-3">
              <h3 className="font-semibold">Cart ({totalCartUnits})</h3>
              {cartItems.map((it) => (
                <div key={it.id} className="border-t py-2 text-sm">
                  <p>
                    {it.subjectName || it.title} · {it.sizeLabel}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    {qty(it.quantity, (d) => handleCartQtyDelta(it.id, d))}
                    <span>{it.unitPrice ? inr(it.unitPrice * it.quantity) : "Quote"}</span>
                    <button
                      className="min-h-11 shrink-0 text-xs underline"
                      onClick={() => handleRemoveCartItem(it.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              <GoldButton onClick={handleSkipAddAndContinueWithCart} className="w-full">
                Continue with cart
              </GoldButton>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-3">
            {products.map((p) => (
              <button
                type="button"
                key={p.id}
                aria-pressed={p.id === selectedProduct.id}
                onClick={() => handleSelectProduct(p)}
                className={`flex min-w-0 items-center gap-3 rounded-xl border bg-white p-2 text-left sm:block sm:p-4 ${p.id === selectedProduct.id ? "border-rosegold-dark ring-1 ring-rosegold-dark" : "border-charcoal/10"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.imageUrl}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-lg object-contain sm:mb-2 sm:h-32 sm:w-full"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="text-sm text-rosegold-dark">{productPrice(p)}</span>
                  <BaseNote src={p.imageUrl} />
                </span>
                {p.id === selectedProduct.id && (
                  <Check className="shrink-0 text-rosegold-dark sm:hidden" size={18} />
                )}
              </button>
            ))}
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold">{selectedProduct.title}</h3>
            {selectedProductCategory !== "Gifting" && (
              <Link
                href="/size-and-photo-guide?from=order&step=2#size-guide"
                className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-semibold text-rosegold-dark underline"
              >
                <Ruler size={15} aria-hidden /> Compare sizes
              </Link>
            )}
          </div>
          {selectedProductSizes.map((sz) => (
            <button
              type="button"
              key={sz.id}
              aria-pressed={selectedSize?.id === sz.id}
              onClick={() => setSizeId(sz.id)}
              className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2 text-left text-sm ${selectedSize?.id === sz.id ? "border-rosegold-dark ring-1 ring-rosegold-dark" : "border-charcoal/15"}`}
            >
              <span>{sz.label}</span>
              <strong>{inr(resolveSizePrice(selectedProduct, sz))}</strong>
            </button>
          ))}
          <Field label={selectedProductCategory === "Gifting" ? "Subject name (optional)" : "Pet name"}>
            <input
              className={inputCls}
              value={name}
              maxLength={60}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
            />
          </Field>
          <Field label="Notes (optional)">
            <textarea
              rows={2}
              className={inputCls}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Pose, markings or other details"
            />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>Quantity</span>
            {qty(quantity, (d) => setQuantity(quantity + d))}
            <strong>{currentUnitPrice ? inr(currentUnitPrice * quantity) : "Quote on WhatsApp"}</strong>
          </div>
        </>
      )}
      {step === 3 &&
        (loading ? (
          <p>Checking sign-in…</p>
        ) : me ? (
          <>
            <PhotoPicker
              guide="/size-and-photo-guide?from=order&step=3#photo-guide"
              photos={allOrderedPhotos}
              onBusy={setUploading}
              onChange={(list) => {
                setPhotos({ ...createEmptyDraftPhotos(), extras: list });
                setError("");
                setSkipPhotosForNow(false);
              }}
            />
            {requiresPetPhotos && !allOrderedPhotos.length && (
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={skipPhotosForNow}
                  onChange={(e) => {
                    setSkipPhotosForNow(e.target.checked);
                    setError("");
                  }}
                />
                Share later from My Orders or WhatsApp
              </label>
            )}
          </>
        ) : (
          <>
            <p className="text-sm">Sign in to upload photos and pay online, or order as a guest.</p>
            {authPanel}
          </>
        ))}
      {step === 4 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Your name">
            <input
              autoComplete="name"
              className={inputCls}
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
            />
          </Field>
          <Field label="WhatsApp number">
            <input
              type="tel"
              autoComplete="tel"
              className={inputCls}
              value={ownerPhone}
              onChange={(e) => setOwnerPhone(e.target.value)}
            />
          </Field>
          <Field label="Email (optional)">
            <input
              type="email"
              autoComplete="email"
              className={inputCls}
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
            />
          </Field>
          <Field label="City">
            <input
              autoComplete="address-level2"
              className={inputCls}
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </Field>
          <Field label="PIN code">
            <input
              inputMode="numeric"
              autoComplete="postal-code"
              className={inputCls}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </Field>
          {deliveryEta && <p className="text-sm">Estimated arrival · {deliveryEta.deliveryWindowLabel}</p>}
          <p className="text-sm sm:col-span-2">
            We’ll confirm delivery details and send updates on WhatsApp.
          </p>
        </div>
      )}
      {step === 5 && (
        <>
          <div className="divide-y rounded-xl bg-white px-4 text-sm">
            {effectiveItems.map((it) => (
              <div className="flex justify-between gap-3 py-3" key={it.id}>
                <div className="min-w-0">
                  <strong>{it.subjectName || it.title}</strong>
                  <p>
                    {it.sizeLabel} × {it.quantity}
                  </p>
                  {it.notes && <p>{it.notes}</p>}
                </div>
                <strong>{it.unitPrice ? inr(it.unitPrice * it.quantity) : "Quote"}</strong>
              </div>
            ))}
            <p className="py-3">
              {ownerName} · {ownerPhone}
              <br />
              {[city, pincode].filter(Boolean).join(" ")} ·{" "}
              {allOrderedPhotos.length ? `${allOrderedPhotos.length} photos` : "Photos later"}
            </p>
            <p className="py-3 font-semibold">
              {hasQuoteOnlyItems ? "Confirm the total on WhatsApp" : `Total · ${inr(totalPrice)}`}
            </p>
          </div>
          <p className="text-sm">Full payment upfront. We’ll send updates and your preview on WhatsApp.</p>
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
                .
              </span>
            </label>
            {termsError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-[#7D2B33]">
                {termsError}
              </p>
            )}
          </div>

          {!me && !hasQuoteOnlyItems && (
            <details>
              <summary className="py-3 text-sm">Sign in to pay online</summary>
              {authPanel}
            </details>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-800">
          {error}
        </p>
      )}
      <div className="order-actions sticky bottom-0 z-20 mt-auto flex items-center gap-2 border-t border-charcoal/15 bg-cream pt-3">
        {step > 1 && (
          <GhostButton disabled={busy || isAnyUploading} className="max-md:!hidden" onClick={goBack}>
            Back
          </GhostButton>
        )}
        {step === 2 && (
          <GhostButton
            className="max-md:flex-1"
            disabled={busy || isAnyUploading || catalogLoading || !!catalogError}
            onClick={() => proceed(true)}
          >
            Add to cart
          </GhostButton>
        )}
        {step === 3 && !me && !loading && (
          <GhostButton
            className="flex-1"
            onClick={() => {
              setWhatsappGuestMode(true);
              changeStep(4);
            }}
          >
            Continue with WhatsApp
          </GhostButton>
        )}
        {step === 5 ? (
          <GoldButton
            className="flex-1"
            disabled={busy || loading}
            onClick={() => handleCreateOrder(me && payNow ? "razorpay" : "whatsapp")}
          >
            {busy ? "Please wait…" : me && payNow ? `Pay ${inr(payNow)}` : "Order via WhatsApp"}
          </GoldButton>
        ) : (
          (step !== 3 || me) && (
            <GoldButton
              className="flex-1"
              disabled={isAnyUploading || catalogLoading || !!catalogError}
              onClick={() => proceed()}
            >
              {isAnyUploading ? "Uploading…" : step === 1 && cartItems.length ? "Add another" : "Continue"}
            </GoldButton>
          )
        )}
      </div>
    </div>
  );
}
