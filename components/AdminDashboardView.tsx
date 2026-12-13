"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GoldButton, GhostButton, StatusPill, inputCls } from "@/components/ui";
import type { DBOrder, DBProduct, DBProductSize, OrderStatus, Category } from "@/lib/db";
import { inr } from "@/lib/catalog";
import { STATUS_LABELS } from "@/lib/types";

export interface StorageProviderUsage {
  configured: boolean;
  usedBytes: number;
  limitBytes: number;
  objectCount: number;
  available: boolean;
}

export interface StorageSummary {
  activeProvider: string;
  r2: StorageProviderUsage;
  supabase: StorageProviderUsage;
}

interface AdminDashboardViewProps {
  initialOrders: DBOrder[];
  initialProducts: DBProduct[];
  adminName: string;
  initialExpiredVideos?: DBOrder[];
  initialPurgeablePhotos?: DBOrder[];
  initialStorageSummary?: StorageSummary | null;
}

type AdminTab = "needs_action" | "orders" | "manual" | "products" | "retention";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

function normalizePhoneForWa(phone?: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildAdminWhatsAppUrl(o: DBOrder): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://dikor.in";
  const trackUrl = `${origin}/dashboard/orders/${o.id}?token=${o.trackingToken}`;
  const statusLabel = STATUS_LABELS[o.status] || o.status;
  const text = `Hi ${o.customerName}, update on your DIKOR 3D order #${o.id} (${o.title}): Current status is "${statusLabel}". Track live progress & manage approvals here: ${trackUrl}`;
  const waNumber = normalizePhoneForWa(o.customerPhone);
  return waNumber
    ? `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function normalizeImageMime(file: File): string {
  const raw = (file.type || "").split(";")[0].trim().toLowerCase();
  if (raw === "image/jpg") return "image/jpeg";
  if (raw) return raw;
  const lower = (file.name || "").toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  return "";
}

const MAX_PRODUCT_IMAGE_BYTES = 75 * 1024 * 1024;
const ALLOWED_PRODUCT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ADVANCE_PRESETS = [70, 75, 100] as const;

async function uploadProductImageFile(file: File): Promise<string> {
  const mime = normalizeImageMime(file);
  if (!ALLOWED_PRODUCT_IMAGE_TYPES.includes(mime)) {
    throw new Error("Unsupported image format. Please choose a JPG, PNG, WebP, or GIF file.");
  }
  if (file.size <= 0) {
    throw new Error("Selected image file is empty.");
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error("Image exceeds the 75 MB maximum upload limit.");
  }

  let fallbackUrl = "/api/media/upload";
  try {
    const presignRes = await fetch("/api/media/upload-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: file.name || "product.jpg",
        contentType: mime,
        sizeBytes: file.size,
        folder: "gifting",
      }),
    });
    const presignData = await presignRes.json().catch(() => ({}));
    if (typeof presignData.fallbackUrl === "string" && presignData.fallbackUrl) {
      fallbackUrl = presignData.fallbackUrl;
    }

    if (presignRes.ok && presignData.uploadUrl) {
      const finalUrl = presignData.publicUrl || presignData.url || "";
      const putRes = await fetch(presignData.uploadUrl, {
        method: presignData.method || "PUT",
        headers: {
          "Content-Type": mime,
          ...(presignData.headers || {}),
        },
        body: file,
      });

      if (putRes.ok && finalUrl) {
        return finalUrl;
      }
    }
  } catch {
    // Fall back to direct multipart upload below
  }

  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", "gifting");
  const fallbackRes = await fetch(fallbackUrl, {
    method: "POST",
    body: fd,
  });
  const fallbackData = await fallbackRes.json().catch(() => ({}));
  if (!fallbackRes.ok) {
    throw new Error(fallbackData.error || `Image upload failed (${fallbackRes.status}).`);
  }
  const uploadedUrl = fallbackData.publicUrl || fallbackData.url || "";
  if (!uploadedUrl) {
    throw new Error("Upload completed without returning an image URL.");
  }
  return uploadedUrl;
}

function getActionReason(o: DBOrder): string | null {
  if (o.status === "cancelled" || o.status === "delivered") return null;
  const advPct = o.advancePct || 75;
  const balPct = Math.max(0, 100 - advPct);
  if (o.status === "changes_requested") return "Revision requested by customer";
  if (o.status === "balance_paid") return "Balance paid, ready to ship";
  if (o.status === "approval_shared") return "360° video awaiting customer approval";
  if (o.status === "approved" || o.status === "balance_pending") {
    return balPct > 0 ? `Approved, awaiting ${balPct}% balance` : "Approved, ready to ship";
  }
  if (o.totalPrice === 0) return "Gifting quote needed";
  if (!o.advancePaid) {
    return advPct === 100 ? "100% upfront payment unpaid" : `${advPct}% advance unpaid`;
  }
  return null;
}

function isOrderNeedsAction(o: DBOrder): boolean {
  return getActionReason(o) !== null;
}

export default function AdminDashboardView({
  initialOrders,
  initialProducts,
  adminName,
  initialExpiredVideos = [],
  initialPurgeablePhotos = [],
  initialStorageSummary = null,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("needs_action");
  const [orders, setOrders] = useState<DBOrder[]>(initialOrders);
  const [products, setProducts] = useState<DBProduct[]>(initialProducts);
  const [expiredVideos, setExpiredVideos] = useState<DBOrder[]>(initialExpiredVideos);
  const [purgeablePhotos, setPurgeablePhotos] = useState<DBOrder[]>(initialPurgeablePhotos);
  const [storageSummary] = useState<StorageSummary | null>(initialStorageSummary);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Inline delete confirmation
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [confirmPurgeOrderId, setConfirmPurgeOrderId] = useState<string | null>(null);

  // Email Customer Modal State
  const [emailModalOrder, setEmailModalOrder] = useState<DBOrder | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailModalError, setEmailModalError] = useState("");

  // Manual Order Form State
  const [manualTitle, setManualTitle] = useState("");
  const [manualCat, setManualCat] = useState<Category>("Dogs");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualEmail, setManualEmail] = useState("");
  const [manualPrice, setManualPrice] = useState("2600");
  const [manualSize, setManualSize] = useState("5-inch · Custom Miniature");
  const [manualSource, setManualSource] = useState<"instagram" | "whatsapp" | "manual_admin">("instagram");
  const [manualCity, setManualCity] = useState("");
  const [manualTagText, setManualTagText] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [createdOrderLink, setCreatedOrderLink] = useState<string | null>(null);
  const [createdOrderMeta, setCreatedOrderMeta] = useState<{ name: string; phone: string; id: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Product Editor Drafts & Add New Product State
  const [productDrafts, setProductDrafts] = useState<Record<string, DBProduct>>(() => {
    const map: Record<string, DBProduct> = {};
    for (const p of initialProducts) {
      map[p.id] = { ...p, sizes: Array.isArray(p.sizes) ? p.sizes.map((s) => ({ ...s })) : [] };
    }
    return map;
  });
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProdTitle, setNewProdTitle] = useState("");
  const [newProdCat, setNewProdCat] = useState<"Dogs" | "Cats" | "Gifting">("Gifting");
  const [newProdTagline, setNewProdTagline] = useState("");
  const [newProdDesc, setNewProdDesc] = useState("");
  const [newProdImage, setNewProdImage] = useState("/images/decor.webp");
  const [newProdPrice, setNewProdPrice] = useState("0");
  const [newProdAdvPct, setNewProdAdvPct] = useState("75");
  const [newProdActive, setNewProdActive] = useState(true);
  const [newProdSizes, setNewProdSizes] = useState<DBProductSize[]>([
    { id: "standard", label: "Standard Custom Piece", price: null },
  ]);
  const [uploadingNewImage, setUploadingNewImage] = useState(false);
  const [uploadingProductImages, setUploadingProductImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!emailModalOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEmailModalOrder(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [emailModalOrder]);

  // Stats
  const totalRevenue = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
  const advanceCollected = orders.filter((o) => o.advancePaid).reduce((sum, o) => sum + (o.advanceAmount || 0), 0);
  const inProductionCount = orders.filter((o) => o.status === "in_production").length;
  const needsActionOrders = useMemo(() => orders.filter(isOrderNeedsAction), [orders]);

  const filteredAllOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchSearch =
        !q ||
        o.title.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        (o.customerEmail || "").toLowerCase().includes(q) ||
        (o.customerPhone || "").includes(q) ||
        (o.city || "").toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || o.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [orders, search, statusFilter]);

  const showFeedback = (okMsg: string) => {
    setError("");
    setNotice(okMsg);
  };

  const showError = (errMsg: string) => {
    setNotice("");
    setError(errMsg);
  };

  // Quick Status Update
  const handleUpdateStatus = async (orderId: string, newStatus: OrderStatus) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) {
        showError(data.error || "Failed to update order status");
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      showFeedback(`Order #${orderId} moved to "${STATUS_LABELS[newStatus] || newStatus}".`);
    } catch {
      showError("Network error while updating order status.");
    } finally {
      setBusy(false);
    }
  };

  // Delete Order
  const handleDeleteOrder = async (orderId: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || "Failed to delete order");
        return;
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      setExpiredVideos((prev) => prev.filter((o) => o.id !== orderId));
      setPurgeablePhotos((prev) => prev.filter((o) => o.id !== orderId));
      setConfirmDeleteOrderId(null);
      showFeedback(`Order #${orderId} deleted.`);
    } catch {
      showError("Network error while deleting order.");
    } finally {
      setBusy(false);
    }
  };

  // Open Email Modal
  const openEmailModal = (o: DBOrder) => {
    setEmailModalOrder(o);
    setEmailModalError("");
    setEmailSubject(`Update on your DIKOR Order #${o.id} (${o.title})`);
    setEmailMessage(
      `Your keepsake is currently at "${STATUS_LABELS[o.status] || o.status}". Please check your live dashboard for the latest progress and craft notes.`
    );
  };

  const handleSendCustomEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailModalOrder) return;
    setSendingEmail(true);
    setEmailModalError("");
    try {
      const res = await fetch(`/api/admin/orders/${emailModalOrder.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: emailSubject,
          message: emailMessage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEmailModalError(data.error || "Failed to send email");
        return;
      }
      if (data.order) {
        setOrders((prev) => prev.map((o) => (o.id === emailModalOrder.id ? data.order : o)));
      }
      const targetEmail = emailModalOrder.customerEmail;
      setEmailModalOrder(null);
      showFeedback(`Email sent to ${targetEmail}${data.mock ? " (logged in local mode)" : ""}.`);
    } catch {
      setEmailModalError("Network error while sending email.");
    } finally {
      setSendingEmail(false);
    }
  };

  // Manual Order Presets
  const applyManualPreset = (cat: "Dogs" | "Cats" | "Gifting", sizePreset?: "5in" | "6in") => {
    setManualCat(cat);
    if (cat === "Gifting") {
      setManualPrice("0");
      setManualSize("Custom Gifting Piece");
    } else if (sizePreset === "6in") {
      setManualPrice("3300");
      setManualSize(`6-inch · Custom ${cat === "Dogs" ? "Dog" : "Cat"} Miniature`);
    } else {
      setManualPrice("2600");
      setManualSize(`5-inch · Custom ${cat === "Dogs" ? "Dog" : "Cat"} Miniature`);
    }
  };

  // Create Manual Order
  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualName.trim()) {
      showError("Please enter both keepsake title and customer name.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: manualTitle.trim(),
          category: manualCat,
          customerName: manualName.trim(),
          customerPhone: manualPhone.trim(),
          customerEmail: manualEmail.trim(),
          price: manualCat === "Gifting" ? Number(manualPrice) || 0 : Number(manualPrice) || 2600,
          size: manualSize.trim() || "5-inch · Custom Miniature",
          city: manualCity.trim() || "Pan India",
          tagText: manualTagText.trim(),
          source: manualSource,
          description: manualNotes.trim(),
          photos: [manualCat === "Cats" ? "/images/cat-figurine-card.jpg" : manualCat === "Gifting" ? "/images/decor.webp" : "/images/hero-dog.webp"],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) {
        showError(data.error || "Failed to create manual order.");
        return;
      }
      setOrders((prev) => [data.order, ...prev]);
      const shareLink = `${window.location.origin}/dashboard/orders/${data.order.id}?token=${data.order.trackingToken}`;
      setCreatedOrderLink(shareLink);
      setCreatedOrderMeta({
        name: manualName.trim(),
        phone: manualPhone.trim(),
        id: data.order.id,
      });
      setCopiedLink(false);
      showFeedback(`Order #${data.order.id} logged successfully.`);
      setManualTitle("");
      setManualName("");
      setManualPhone("");
      setManualEmail("");
      setManualTagText("");
      setManualNotes("");
    } catch {
      showError("Network error while creating manual order.");
    } finally {
      setBusy(false);
    }
  };

  // Product Draft Helpers
  const updateDraft = (productId: string, patch: Partial<DBProduct>) => {
    setProductDrafts((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || products.find((p) => p.id === productId)!),
        ...patch,
      },
    }));
  };

  const handleSaveProduct = async (productId: string) => {
    const draft = productDrafts[productId];
    if (!draft) return;
    if (!draft.title.trim()) {
      showError("Product title cannot be empty.");
      return;
    }
    const clampedPrice = Math.max(0, Math.round(Number(draft.basePrice) || 0));
    const clampedAdv = Math.min(100, Math.max(10, Math.round(Number(draft.advancePct) || 75)));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: productId,
          title: draft.title.trim(),
          category: draft.category,
          tagline: draft.tagline,
          description: draft.description,
          imageUrl: draft.imageUrl.trim() || "/images/decor.webp",
          basePrice: clampedPrice,
          advancePct: clampedAdv,
          sizes: draft.sizes,
          isActive: draft.isActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || "Failed to save product.");
        return;
      }
      const saved = data.product || draft;
      setProducts((prev) => prev.map((p) => (p.id === productId ? saved : p)));
      setProductDrafts((prev) => ({ ...prev, [productId]: saved }));
      showFeedback(`Saved "${saved.title}" changes.`);
    } catch {
      showError("Network error while saving product.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdTitle.trim()) {
      showError("Enter a product title.");
      return;
    }
    const clampedAdv = Math.min(100, Math.max(10, Math.round(Number(newProdAdvPct) || 75)));
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newProdTitle.trim(),
          category: newProdCat,
          tagline: newProdTagline.trim(),
          description: newProdDesc.trim(),
          imageUrl: newProdImage.trim() || "/images/decor.webp",
          basePrice: Math.max(0, Math.round(Number(newProdPrice) || 0)),
          advancePct: clampedAdv,
          sizes: newProdSizes,
          isActive: newProdActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.product) {
        showError(data.error || "Failed to add product.");
        return;
      }
      const created: DBProduct = data.product;
      setProducts((prev) => [...prev, created]);
      setProductDrafts((prev) => ({ ...prev, [created.id]: created }));
      setNewProdTitle("");
      setNewProdTagline("");
      setNewProdDesc("");
      setNewProdImage("/images/decor.webp");
      setNewProdPrice("0");
      setNewProdAdvPct("75");
      setNewProdActive(true);
      setNewProdSizes([{ id: "standard", label: "Standard Custom Piece", price: null }]);
      setShowNewProduct(false);
      showFeedback(`Added "${created.title}" to catalog.`);
    } catch {
      showError("Network error while adding product.");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadNewProductImage = async (file: File | null) => {
    if (!file) return;
    setUploadingNewImage(true);
    setError("");
    setNotice("");
    try {
      const url = await uploadProductImageFile(file);
      setNewProdImage(url);
      showFeedback("New product image uploaded.");
    } catch (e) {
      showError(e instanceof Error ? e.message : "Could not upload product image.");
    } finally {
      setUploadingNewImage(false);
    }
  };

  const handleUploadExistingProductImage = async (productId: string, file: File | null) => {
    if (!file) return;
    setUploadingProductImages((prev) => ({ ...prev, [productId]: true }));
    setError("");
    setNotice("");
    try {
      const url = await uploadProductImageFile(file);
      updateDraft(productId, { imageUrl: url });
      showFeedback("Product image uploaded. Click Save Changes to publish.");
    } catch (e) {
      showError(e instanceof Error ? e.message : "Could not upload product image.");
    } finally {
      setUploadingProductImages((prev) => ({ ...prev, [productId]: false }));
    }
  };

  const handleToggleProductActive = async (productId: string) => {
    const currentDraft = productDrafts[productId] || products.find((p) => p.id === productId);
    if (!currentDraft) return;
    const nextActive = !currentDraft.isActive;
    updateDraft(productId, { isActive: nextActive });
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: productId, isActive: nextActive }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        updateDraft(productId, { isActive: !nextActive });
        showError(data.error || "Failed to update product visibility.");
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, isActive: nextActive } : p))
      );
      showFeedback(
        nextActive
          ? `"${currentDraft.title}" is now Active on storefront & gallery.`
          : `"${currentDraft.title}" is now Paused (hidden from storefront).`
      );
    } catch {
      updateDraft(productId, { isActive: !nextActive });
      showError("Network error while updating product visibility.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProductPermanent = async (productId: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(
        `/api/admin/products?id=${encodeURIComponent(productId)}&permanent=1`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || "Failed to permanently delete product.");
        return;
      }
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setProductDrafts((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      setConfirmDeleteProductId(null);
      showFeedback("Product permanently deleted from catalog.");
    } catch {
      showError("Network error while deleting product.");
    } finally {
      setBusy(false);
    }
  };

  // Retention Cleanup Handlers
  const handleRun7DayVideoCleanup = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/cron/cleanup-media", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || "7-day video cleanup failed.");
        return;
      }
      const cleanedIds: string[] = Array.isArray(data.processedOrderIds) ? data.processedOrderIds : [];
      if (cleanedIds.length > 0) {
        const nowIso = new Date().toISOString();
        setOrders((prev) =>
          prev.map((o) =>
            cleanedIds.includes(o.id)
              ? { ...o, approvalVideoUrl: null, proofVideoDeletedAt: nowIso }
              : o
          )
        );
        setExpiredVideos((prev) => prev.filter((o) => !cleanedIds.includes(o.id)));
      }
      showFeedback(
        `7-day video cleanup finished: checked ${data.checked ?? 0}, deleted ${data.deletedCount ?? 0} video(s).`
      );
    } catch {
      showError("Network error during 7-day video cleanup.");
    } finally {
      setBusy(false);
    }
  };

  const handlePurgeOrderPhotos = async (orderId: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/purge-photos`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError(data.error || "Failed to purge extra photos.");
        return;
      }
      if (data.order) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
      }
      setPurgeablePhotos((prev) => prev.filter((o) => o.id !== orderId));
      setConfirmPurgeOrderId(null);
      showFeedback(
        `Purged ${data.purgedCount ?? 0} extra photo(s) for Order #${orderId} and preserved main image.`
      );
    } catch {
      showError("Network error while purging photos.");
    } finally {
      setBusy(false);
    }
  };

  const renderOrderTableOrCards = (list: DBOrder[], showReasonBadge: boolean) => {
    if (list.length === 0) {
      return (
        <div className="rounded-sm border border-charcoal/15 bg-white p-10 text-center">
          <p className="font-display text-2xl text-charcoal">No orders in this view</p>
          <p className="mt-1 text-xs text-charcoal-muted">
            {showReasonBadge
              ? "All active orders are currently up to date."
              : "Adjust your search or status filters to see more orders."}
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Mobile & iPad Cards (< lg) */}
        <div className="grid gap-4 lg:hidden">
          {list.map((o) => {
            const reason = showReasonBadge ? getActionReason(o) : null;
            const waUrl = buildAdminWhatsAppUrl(o);
            const isDeleting = confirmDeleteOrderId === o.id;
            return (
              <div key={o.id} className="min-w-0 space-y-4 rounded-sm border border-charcoal/15 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gold-dark">
                      #{o.id} · {o.category} · via {o.source || "web"}
                    </p>
                    <h3 className="mt-0.5 break-words font-display text-xl font-bold text-charcoal">{o.title}</h3>
                    <p className="break-words text-xs text-charcoal-muted">
                      {o.customerName} ({o.customerPhone || o.customerEmail || "Guest"})
                    </p>
                  </div>
                  <StatusPill status={o.status} />
                </div>

                {reason && (
                  <p className="rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-3 py-2 text-xs font-semibold text-[#6D5218]">
                    Action: {reason}
                  </p>
                )}

                {Array.isArray(o.items) && o.items.length > 0 && (
                  <div className="rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-charcoal-muted">
                      Order Items ({o.items.length} {o.items.length === 1 ? "item" : "items"})
                    </p>
                    <ul className="mt-1.5 space-y-1">
                      {o.items.map((it, idx) => (
                        <li
                          key={`${it.id || idx}-${idx}`}
                          className="flex items-start justify-between gap-2 text-charcoal-soft"
                        >
                          <span className="min-w-0 break-words">
                            <strong className="text-charcoal">{it.quantity}x</strong> {it.title} ({it.sizeLabel})
                            {it.tagText || it.subjectName ? ` · "${it.tagText || it.subjectName}"` : ""}
                          </span>
                          <span className="shrink-0 font-semibold text-charcoal">
                            {it.unitPrice > 0 ? inr(it.unitPrice * it.quantity) : "Quote"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-sm border border-charcoal/10 bg-[#FAF7F2] p-3 text-xs">
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase text-charcoal-muted">Total</span>
                    <strong className="break-words">{o.totalPrice ? inr(o.totalPrice) : "Quote"}</strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase text-charcoal-muted">Advance</span>
                    <strong className={o.advancePaid ? "text-[#1D4E32]" : "text-[#7D2B33]"}>
                      {o.advancePaid ? "Paid" : "Due"}
                    </strong>
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] uppercase text-charcoal-muted">Balance</span>
                    <strong className={o.balancePaid ? "text-[#1D4E32]" : "text-charcoal"}>
                      {o.balancePaid ? "Paid" : "Due"}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#1D4E32] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => openEmailModal(o)}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    Email
                  </button>
                  <Link
                    href={`/invoice/${o.id}`}
                    target="_blank"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-gold-dark px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    Invoice
                  </Link>
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#1C1917] px-4 py-2 text-xs font-bold text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                  >
                    Manage
                  </Link>
                  {!isDeleting ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteOrderId(o.id)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                    >
                      Delete
                    </button>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDeleteOrder(o.id)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-[#7D2B33] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#622026] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOrderId(null)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal hover:border-charcoal"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table (lg+) */}
        <div className="hidden overflow-x-auto rounded-sm border border-charcoal/15 bg-white lg:block">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-charcoal/10 bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-charcoal-muted">
              <tr>
                <th className="px-4 py-3.5">Order &amp; Subject</th>
                <th className="px-4 py-3.5">Client &amp; Source</th>
                <th className="px-4 py-3.5">Pricing (Adv / Bal)</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Quick Advance</th>
                <th className="px-4 py-3.5 text-right">Contact, Invoice &amp; Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-charcoal/10">
              {list.map((o) => {
                const reason = showReasonBadge ? getActionReason(o) : null;
                const waUrl = buildAdminWhatsAppUrl(o);
                const isDeleting = confirmDeleteOrderId === o.id;
                return (
                  <tr key={o.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="px-4 py-4">
                      <p className="text-sm font-bold text-charcoal">{o.title}</p>
                      <p className="text-[11px] text-charcoal-muted">
                        #{o.id} · {o.size} · {new Date(o.createdAt).toLocaleDateString("en-IN")}
                      </p>
                      {Array.isArray(o.items) && o.items.length > 0 && (
                        <div className="mt-1.5 space-y-0.5 rounded-sm border border-charcoal/10 bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] text-charcoal-soft">
                          <p className="font-bold uppercase tracking-wider text-charcoal">
                            {o.items.length} {o.items.length === 1 ? "item" : "items"}
                          </p>
                          {o.items.map((it, idx) => (
                            <p key={`${it.id || idx}-${idx}`} className="truncate">
                              {it.quantity}x {it.title} ({it.sizeLabel}) ·{" "}
                              {it.unitPrice > 0 ? inr(it.unitPrice * it.quantity) : "Quote"}
                            </p>
                          ))}
                        </div>
                      )}
                      {reason && (
                        <p className="mt-1 inline-block rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-2 py-0.5 text-[11px] font-semibold text-[#6D5218]">
                          {reason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-charcoal">{o.customerName}</p>
                      <p className="text-[11px] text-charcoal-muted">
                        {o.customerPhone || o.customerEmail || "Guest"}
                      </p>
                      <span className="mt-1 inline-block rounded-sm border border-charcoal/15 bg-[#FAF7F2] px-2 py-0.5 text-[10px] uppercase tracking-wider text-charcoal-soft">
                        via {o.source || "web"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-display text-sm font-bold text-charcoal">
                        {o.totalPrice ? inr(o.totalPrice) : "WhatsApp Quote"}
                      </p>
                      <p className="text-[11px] text-charcoal-muted">
                        Adv:{" "}
                        {o.advancePaid ? (
                          <span className="font-bold text-[#1D4E32]">Paid ({inr(o.advanceAmount)})</span>
                        ) : (
                          <span className="font-semibold text-[#7D2B33]">Due ({inr(o.advanceAmount)})</span>
                        )}
                      </p>
                      <p className="text-[11px] text-charcoal-muted">
                        Bal:{" "}
                        {o.balancePaid ? (
                          <span className="font-bold text-[#1D4E32]">Paid ({inr(o.balanceAmount)})</span>
                        ) : (
                          <span>Due ({inr(o.balanceAmount)})</span>
                        )}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <StatusPill status={o.status} />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {o.status === "photos_received" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "advance_paid")}
                            className="min-h-[44px] rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-3 py-1.5 text-[11px] font-bold text-[#1D4E32] transition-colors hover:bg-[#E1ECE3] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Adv Paid
                          </button>
                        )}
                        {o.status === "advance_paid" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "in_production")}
                            className="min-h-[44px] rounded-sm border border-[#C9A227]/45 bg-[#F9F3E4] px-3 py-1.5 text-[11px] font-bold text-[#6D5218] transition-colors hover:bg-[#F1E6CC] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Start PLA Print
                          </button>
                        )}
                        {o.status === "approval_shared" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "approved")}
                            className="min-h-[44px] rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-3 py-1.5 text-[11px] font-bold text-[#1D4E32] transition-colors hover:bg-[#E1ECE3] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Approved
                          </button>
                        )}
                        {(o.status === "approved" || o.status === "balance_pending") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "balance_paid")}
                            className="min-h-[44px] rounded-sm border border-[#C9A227]/45 bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-bold text-gold-dark transition-colors hover:bg-[#F9F3E4] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Balance Paid
                          </button>
                        )}
                        {o.status === "balance_paid" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "shipped")}
                            className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-bold text-charcoal transition-colors hover:bg-cream-dark disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Shipped
                          </button>
                        )}
                        {o.status === "shipped" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdateStatus(o.id, "delivered")}
                            className="min-h-[44px] rounded-sm bg-[#1C1917] px-3 py-1.5 text-[11px] font-bold text-[#FAF5EC] transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Delivered
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] items-center rounded-sm bg-[#1D4E32] px-3.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => openEmailModal(o)}
                          className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-3.5 py-1.5 text-[11px] font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Email
                        </button>
                        <Link
                          href={`/invoice/${o.id}`}
                          target="_blank"
                          className="inline-flex min-h-[44px] items-center rounded-sm border border-gold-dark px-3.5 py-1.5 text-[11px] font-bold text-charcoal transition-colors hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Invoice
                        </Link>
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="inline-flex min-h-[44px] items-center rounded-sm bg-[#1C1917] px-3.5 py-1.5 text-[11px] font-bold text-[#FAF5EC] transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Manage
                        </Link>
                        {!isDeleting ? (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(o.id)}
                            className="inline-flex min-h-[44px] items-center rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-3.5 py-1.5 text-[11px] font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                          >
                            Delete
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteOrder(o.id)}
                              className="inline-flex min-h-[44px] items-center rounded-sm bg-[#7D2B33] px-3.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#622026] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-3 py-1.5 text-[11px] font-bold text-charcoal hover:border-charcoal"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const tabItems: { key: AdminTab; label: string }[] = [
    { key: "needs_action", label: `Needs Action (${needsActionOrders.length})` },
    { key: "orders", label: `All Orders (${orders.length})` },
    { key: "manual", label: "Manual DM Order" },
    { key: "products", label: `Catalog & Pricing (${products.length})` },
    {
      key: "retention",
      label: `Media & Retention (${expiredVideos.length + purgeablePhotos.length})`,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Studio Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-charcoal/10 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-rosegold-dark">
            DIKOR · A Brand of Qanimo · Studio HQ
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-bold text-charcoal md:text-4xl">
              Admin Command Center
            </h1>
            <Link
              href="/profile"
              className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-charcoal transition-colors hover:border-charcoal hover:bg-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2"
            >
              Edit Admin Profile
            </Link>
          </div>
          <p className="mt-1 text-xs text-charcoal-muted">
            Signed in as {adminName} · Jalandhar PLA Craft Studio &amp; Fulfillment
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
          {tabItems.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex min-h-[44px] items-center rounded-sm border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 ${
                  active
                    ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                    : "border-charcoal/15 bg-white text-charcoal-soft hover:border-rosegold-dark hover:text-charcoal"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-4 rounded-sm border border-[#1D4E32]/25 bg-[#EFF5F0] px-4 py-3 text-sm font-semibold text-[#1D4E32]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs uppercase tracking-wider text-[#1D4E32] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-3 text-sm font-semibold text-[#7D2B33]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="min-h-[44px] shrink-0 rounded-sm px-2 text-xs uppercase tracking-wider text-[#7D2B33] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-sm border border-charcoal/10 bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">Needs Action</p>
          <p className="mt-1 font-display text-2xl font-bold text-rosegold-dark sm:text-3xl">{needsActionOrders.length}</p>
          <p className="mt-1 text-[11px] text-charcoal-muted">Unpaid, review, revisions, ready to ship</p>
        </div>
        <div className="rounded-sm border border-charcoal/10 bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">Advance Collected</p>
          <p className="mt-1 font-display text-2xl font-bold text-gold-dark sm:text-3xl">{inr(advanceCollected)}</p>
          <p className="mt-1 text-[11px] text-charcoal-muted">Gross pipeline: {inr(totalRevenue)}</p>
        </div>
        <div className="rounded-sm border border-charcoal/10 bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">In PLA Studio</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#6D5218] sm:text-3xl">{inProductionCount}</p>
          <p className="mt-1 text-[11px] text-charcoal-muted">8-day crafting queue</p>
        </div>
        <div className="rounded-sm border border-charcoal/10 bg-white p-4 sm:p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-muted">Retention Queue</p>
          <p className="mt-1 font-display text-2xl font-bold text-charcoal sm:text-3xl">
            {expiredVideos.length + purgeablePhotos.length}
          </p>
          <p className="mt-1 text-[11px] text-charcoal-muted">
            {expiredVideos.length} videos &gt;7d · {purgeablePhotos.length} photos &gt;30d
          </p>
        </div>
      </div>

      {/* TAB 1: NEEDS ACTION */}
      {activeTab === "needs_action" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl text-charcoal">Orders Requiring Action</h2>
            <p className="text-xs text-charcoal-muted">
              Unpaid advances, approval waiting, customer revision requests, and balance-paid orders ready for courier.
            </p>
          </div>
          {renderOrderTableOrCards(needsActionOrders, true)}
        </div>
      )}

      {/* TAB 2: ALL ORDERS */}
      {activeTab === "orders" && (
        <div className="space-y-4">
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-sm border border-charcoal/10 bg-white p-4 sm:flex-row sm:items-center">
            <label htmlFor="admin-order-search" className="sr-only">
              Search orders
            </label>
            <input
              id="admin-order-search"
              type="search"
              placeholder="Search order ID, pet name, customer, email, phone, or city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[44px] w-full rounded-sm border border-charcoal/20 px-4 py-2 text-xs text-charcoal focus:border-charcoal focus:outline-none focus:ring-2 focus:ring-gold/30 sm:max-w-md"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                "all",
                "photos_received",
                "advance_paid",
                "in_production",
                "approval_shared",
                "changes_requested",
                "approved",
                "balance_paid",
                "shipped",
                "delivered",
                "cancelled",
              ].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[44px] rounded-sm border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark ${
                    statusFilter === st
                      ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                      : "border-charcoal/15 bg-[#FAF7F2] text-charcoal-soft hover:border-charcoal/40 hover:text-charcoal"
                  }`}
                >
                  {st === "all" ? "All" : STATUS_LABELS[st as OrderStatus] || st}
                </button>
              ))}
            </div>
          </div>

          {renderOrderTableOrCards(filteredAllOrders, false)}
        </div>
      )}

      {/* TAB 3: MANUAL DM ORDER */}
      {activeTab === "manual" && (
        <div className="mx-auto max-w-3xl rounded-sm border border-gold/40 bg-white p-6 md:p-10">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-charcoal">
              Add Manual Instagram / WhatsApp DM Order
            </h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Log offline orders with Dogs/Cats ₹2,600 / ₹3,300 presets or Gifting quotes, then send the tracking link on WhatsApp.
            </p>
          </div>

          {/* Quick Presets */}
          <div className="mb-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyManualPreset("Dogs", "5in")}
              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Dog 5-inch (₹2,600)
            </button>
            <button
              type="button"
              onClick={() => applyManualPreset("Dogs", "6in")}
              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Dog 6-inch (₹3,300)
            </button>
            <button
              type="button"
              onClick={() => applyManualPreset("Cats", "5in")}
              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Cat 5-inch (₹2,600)
            </button>
            <button
              type="button"
              onClick={() => applyManualPreset("Cats", "6in")}
              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Cat 6-inch (₹3,300)
            </button>
            <button
              type="button"
              onClick={() => applyManualPreset("Gifting")}
              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
            >
              Custom Gifting / Base
            </button>
          </div>

          <form onSubmit={handleCreateManualOrder} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Source Channel</span>
                <select
                  value={manualSource}
                  onChange={(e) => setManualSource(e.target.value as "instagram" | "whatsapp" | "manual_admin")}
                  className={`${inputCls} min-h-[44px] text-xs`}
                >
                  <option value="instagram">Instagram DM (@dikor_in)</option>
                  <option value="whatsapp">WhatsApp Chat (+91 98780 70123)</option>
                  <option value="manual_admin">Studio Walk-in / Phone</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Category</span>
                <select
                  value={manualCat}
                  onChange={(e) => applyManualPreset(e.target.value as "Dogs" | "Cats" | "Gifting")}
                  className={`${inputCls} min-h-[44px] text-xs`}
                >
                  <option value="Dogs">Dogs (5&quot; ₹2,600 / 6&quot; ₹3,300)</option>
                  <option value="Cats">Cats (5&quot; ₹2,600 / 6&quot; ₹3,300)</option>
                  <option value="Gifting">Gifting (Custom Quote)</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-charcoal">Keepsake Title</span>
              <input
                type="text"
                placeholder="e.g. Leo: Golden Retriever 5-inch Sitting Pose"
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                className={`${inputCls} min-h-[44px] text-xs`}
                required
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Customer Name</span>
                <input
                  type="text"
                  placeholder="Rahul Sharma"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">WhatsApp / Phone</span>
                <input
                  type="tel"
                  placeholder="9876543210"
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Customer Email</span>
                <input
                  type="email"
                  placeholder="customer@example.com"
                  value={manualEmail}
                  onChange={(e) => setManualEmail(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Agreed Price (INR)</span>
                <input
                  type="number"
                  min={0}
                  value={manualPrice}
                  onChange={(e) => setManualPrice(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Scale / Size</span>
                <input
                  type="text"
                  value={manualSize}
                  onChange={(e) => setManualSize(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Destination City</span>
                <input
                  type="text"
                  placeholder="Mumbai, Maharashtra"
                  value={manualCity}
                  onChange={(e) => setManualCity(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">
                  Free Personalised Name (Optional)
                </span>
                <input
                  type="text"
                  placeholder="e.g. Leo"
                  value={manualTagText}
                  onChange={(e) => setManualTagText(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-charcoal">Craft Notes</span>
                <input
                  type="text"
                  placeholder="Coat markings, ear pose, or gifting details"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                />
              </label>
            </div>

            <GoldButton type="submit" disabled={busy} className="w-full">
              {busy ? "Registering Order..." : "Create Order & Generate Tracking Link"}
            </GoldButton>
          </form>

          {createdOrderLink && (
            <div className="mt-6 rounded-sm border border-[#C9A227]/45 bg-[#FAF7F2] p-5">
              <label htmlFor="manual-created-order-link" className="block text-xs font-bold text-charcoal">
                Order #{createdOrderMeta?.id} Customer Tracking &amp; Payment Link:
              </label>
              <input
                id="manual-created-order-link"
                type="text"
                readOnly
                value={createdOrderLink}
                className="mt-2 min-h-[44px] w-full rounded-sm border border-charcoal/20 bg-white px-3 py-2 text-xs text-charcoal select-all focus:border-charcoal focus:outline-none focus:ring-2 focus:ring-gold/30"
              />
              <div className="mt-3 flex flex-wrap gap-2.5">
                <a
                  href={(() => {
                    const waDigits = normalizePhoneForWa(createdOrderMeta?.phone);
                    const msg = `Hi ${createdOrderMeta?.name || "there"}, your DIKOR 3D order #${createdOrderMeta?.id || ""} has been logged. Track live craft progress & approve your 360-degree video here: ${createdOrderLink}`;
                    return waDigits
                      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(msg)}`
                      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                  })()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-sm bg-[#1D4E32] px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#163C26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                >
                  Send on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(createdOrderLink);
                    setCopiedLink(true);
                  }}
                  className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-5 py-2 text-xs font-semibold text-charcoal transition-colors hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                >
                  {copiedLink ? "Link Copied" : "Copy Link"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CATALOG & PRICING */}
      {activeTab === "products" && (
        <div className="space-y-6">
          <div className="rounded-sm border border-charcoal/10 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-charcoal">
                  Studio Catalog &amp; Pricing Management
                </h2>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Edit titles, categories, base prices, advance percentages, individual 5&quot;/6&quot; size prices, or add new Gifting items.
                </p>
              </div>
              <GoldButton type="button" onClick={() => setShowNewProduct((v) => !v)}>
                {showNewProduct ? "Close Form" : "+ Add New Product / Gifting Item"}
              </GoldButton>
            </div>

            {showNewProduct && (
              <form
                onSubmit={handleCreateProduct}
                className="mt-6 space-y-5 rounded-sm border border-gold/40 bg-cream/60 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-xl font-bold text-charcoal">
                    New Catalog / Gifting Item
                  </h3>
                  <button
                    type="button"
                    onClick={() => setNewProdActive((v) => !v)}
                    className={`min-h-[44px] cursor-pointer rounded-sm border px-4 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark ${
                      newProdActive
                        ? "border-[#1D4E32]/25 bg-[#EFF5F0] text-[#1D4E32] hover:bg-[#E1ECE3]"
                        : "border-charcoal/20 bg-white text-charcoal-muted hover:border-charcoal"
                    }`}
                  >
                    {newProdActive ? "Status: Active (Click to Pause)" : "Status: Paused (Click to Activate)"}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-charcoal">Title</span>
                    <input
                      type="text"
                      value={newProdTitle}
                      onChange={(e) => setNewProdTitle(e.target.value)}
                      placeholder="e.g. Walnut Display Base Pedestal"
                      className={`${inputCls} min-h-[44px] text-xs`}
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-charcoal">Category</span>
                    <select
                      value={newProdCat}
                      onChange={(e) => setNewProdCat(e.target.value as "Dogs" | "Cats" | "Gifting")}
                      className={`${inputCls} min-h-[44px] text-xs`}
                    >
                      <option value="Dogs">Dogs</option>
                      <option value="Cats">Cats</option>
                      <option value="Gifting">Gifting</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-charcoal">
                      Base Price (INR, 0 for WhatsApp quote)
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      className={`${inputCls} min-h-[44px] text-xs`}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-charcoal">Tagline</span>
                    <input
                      type="text"
                      value={newProdTagline}
                      onChange={(e) => setNewProdTagline(e.target.value)}
                      placeholder="Short one-line highlight"
                      className={`${inputCls} min-h-[44px] text-xs`}
                    />
                  </label>

                  <div>
                    <label htmlFor="new-prod-adv-pct" className="mb-1 block text-xs font-semibold text-charcoal">
                      Minimum Advance % (10 to 100)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        id="new-prod-adv-pct"
                        type="number"
                        min={10}
                        max={100}
                        value={newProdAdvPct}
                        onChange={(e) => setNewProdAdvPct(e.target.value)}
                        className={`${inputCls} min-h-[44px] w-28 text-xs font-bold`}
                      />
                      {ADVANCE_PRESETS.map((pct) => {
                        const isSelected = Number(newProdAdvPct) === pct;
                        return (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setNewProdAdvPct(String(pct))}
                            className={`min-h-[44px] cursor-pointer rounded-sm border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark ${
                              isSelected
                                ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                                : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
                            }`}
                          >
                            {pct}%
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Product Image Upload + Preview + Editable URL */}
                <div className="grid grid-cols-1 gap-4 rounded-sm border border-charcoal/10 bg-white p-4 sm:grid-cols-[180px_1fr]">
                  <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={newProdImage || "/images/decor.webp"}
                      alt={newProdTitle || "New product preview"}
                      width={400}
                      height={300}
                      className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="new-prod-file" className="mb-1 block text-xs font-semibold text-charcoal">
                        Upload Product Photo (folder: gifting)
                      </label>
                      <input
                        id="new-prod-file"
                        type="file"
                        accept="image/*"
                        disabled={uploadingNewImage || busy}
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          e.target.value = "";
                          void handleUploadNewProductImage(f);
                        }}
                        className="min-h-[44px] w-full cursor-pointer text-xs file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border-0 file:bg-[#1C1917] file:px-4 file:py-2 file:text-xs file:font-bold file:text-[#FAF5EC] hover:file:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                      />
                      {uploadingNewImage && (
                        <p className="mt-1 text-xs font-semibold text-rosegold-dark">
                          Uploading image to studio storage...
                        </p>
                      )}
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-charcoal">Image URL</span>
                      <input
                        type="text"
                        value={newProdImage}
                        onChange={(e) => setNewProdImage(e.target.value)}
                        placeholder="/images/decor.webp or uploaded URL"
                        className={`${inputCls} min-h-[44px] text-xs`}
                      />
                    </label>
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-charcoal">Description</span>
                  <textarea
                    rows={2}
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="PLA craft details, dimensions, or customisation info..."
                    className={`${inputCls} text-xs`}
                  />
                </label>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-charcoal">Size Options</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewProdSizes((prev) => [
                          ...prev,
                          {
                            id: `size-${Date.now().toString(36)}-${prev.length + 1}`,
                            label: "New Size",
                            price: 2600,
                          },
                        ])
                      }
                      className="min-h-[44px] cursor-pointer px-3 text-xs font-bold text-rosegold-dark underline"
                    >
                      + Add Size Option
                    </button>
                  </div>
                  {newProdSizes.map((sz, idx) => (
                    <div key={`${sz.id}-${idx}`} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        value={sz.label}
                        aria-label={`New size option ${idx + 1} label`}
                        onChange={(e) =>
                          setNewProdSizes((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                          )
                        }
                        placeholder="Size label (e.g. 5-inch)"
                        className={`${inputCls} min-h-[44px] text-xs`}
                      />
                      <input
                        type="number"
                        min={0}
                        value={sz.price ?? ""}
                        aria-label={`New size option ${idx + 1} price in INR`}
                        onChange={(e) =>
                          setNewProdSizes((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, price: e.target.value === "" ? null : Number(e.target.value) }
                                : item
                            )
                          )
                        }
                        placeholder="Price (INR)"
                        className={`${inputCls} min-h-[44px] text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => setNewProdSizes((prev) => prev.filter((_, i) => i !== idx))}
                        className="min-h-[44px] cursor-pointer rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-3 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF]"
                      >
                        Remove Size
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3">
                  <GoldButton type="submit" disabled={busy || uploadingNewImage}>
                    {busy ? "Adding..." : "Create Product"}
                  </GoldButton>
                  <GhostButton type="button" onClick={() => setShowNewProduct(false)}>
                    Cancel
                  </GhostButton>
                </div>
              </form>
            )}

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {products.map((p) => {
                const draft = productDrafts[p.id] || p;
                const isDeleting = confirmDeleteProductId === p.id;
                const isImgUploading = Boolean(uploadingProductImages[p.id]);
                return (
                  <div
                    key={p.id}
                    className={`space-y-4 rounded-sm border p-5 ${
                      draft.isActive ? "border-charcoal/15 bg-cream/30" : "border-charcoal/10 bg-cream/70 opacity-85"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-muted">
                          ID: {p.id}
                        </span>
                        <span
                          className={`rounded-sm border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            draft.isActive
                              ? "border-[#1D4E32]/25 bg-[#EFF5F0] text-[#1D4E32]"
                              : "border-charcoal/20 bg-white text-charcoal-muted"
                          }`}
                        >
                          {draft.isActive ? "Active" : "Paused"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleProductActive(p.id)}
                        className={`min-h-[44px] cursor-pointer rounded-sm border px-4 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark disabled:cursor-not-allowed disabled:opacity-50 ${
                          draft.isActive
                            ? "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
                            : "border-[#1D4E32]/25 bg-[#EFF5F0] text-[#1D4E32] hover:bg-[#E1ECE3]"
                        }`}
                      >
                        {draft.isActive ? "Pause Product" : "Activate Product"}
                      </button>
                    </div>

                    {/* Product Photo Upload + Preview + URL */}
                    <div className="grid grid-cols-1 gap-3 rounded-sm border border-charcoal/10 bg-white p-3.5 sm:grid-cols-[136px_1fr]">
                      <div className="overflow-hidden rounded-sm border border-charcoal/10 bg-[#F3ECE1] p-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={draft.imageUrl || "/images/decor.webp"}
                          alt={draft.title || p.title}
                          width={320}
                          height={240}
                          className="aspect-[4/3] w-full bg-[#F3ECE1] object-contain"
                        />
                      </div>
                      <div className="space-y-2">
                        <div>
                          <label
                            htmlFor={`prod-img-file-${p.id}`}
                            className="mb-1 block text-[11px] font-semibold text-charcoal-muted"
                          >
                            Upload Photo (gifting folder)
                          </label>
                          <input
                            id={`prod-img-file-${p.id}`}
                            type="file"
                            accept="image/*"
                            disabled={isImgUploading || busy}
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              e.target.value = "";
                              void handleUploadExistingProductImage(p.id, f);
                            }}
                            className="min-h-[44px] w-full cursor-pointer text-[11px] file:mr-2.5 file:min-h-[44px] file:cursor-pointer file:rounded-sm file:border-0 file:bg-[#1C1917] file:px-3 file:py-1.5 file:text-[11px] file:font-bold file:text-[#FAF5EC] hover:file:bg-black disabled:cursor-not-allowed disabled:opacity-60"
                          />
                          {isImgUploading && (
                            <p className="mt-1 text-[11px] font-semibold text-rosegold-dark">
                              Uploading photo...
                            </p>
                          )}
                        </div>
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Image URL</span>
                          <input
                            type="text"
                            value={draft.imageUrl}
                            onChange={(e) => updateDraft(p.id, { imageUrl: e.target.value })}
                            className={`${inputCls} min-h-[44px] text-xs`}
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Title</span>
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) => updateDraft(p.id, { title: e.target.value })}
                          className={`${inputCls} min-h-[44px] text-xs font-bold`}
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Category</span>
                        <select
                          value={draft.category}
                          onChange={(e) => updateDraft(p.id, { category: e.target.value })}
                          className={`${inputCls} min-h-[44px] text-xs`}
                        >
                          <option value="Dogs">Dogs</option>
                          <option value="Cats">Cats</option>
                          <option value="Gifting">Gifting</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Base Price (INR)</span>
                        <input
                          type="number"
                          min={0}
                          value={draft.basePrice}
                          onChange={(e) => updateDraft(p.id, { basePrice: Number(e.target.value) })}
                          className={`${inputCls} min-h-[44px] text-xs font-bold`}
                        />
                      </label>
                      <div>
                        <label
                          htmlFor={`prod-adv-pct-${p.id}`}
                          className="mb-1 block text-[11px] font-semibold text-charcoal-muted"
                        >
                          Minimum Advance % (10 to 100)
                        </label>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            id={`prod-adv-pct-${p.id}`}
                            type="number"
                            min={10}
                            max={100}
                            value={draft.advancePct}
                            onChange={(e) => updateDraft(p.id, { advancePct: Number(e.target.value) })}
                            className={`${inputCls} min-h-[44px] w-20 text-xs font-bold`}
                          />
                          {ADVANCE_PRESETS.map((pct) => {
                            const selected = Number(draft.advancePct) === pct;
                            return (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => updateDraft(p.id, { advancePct: pct })}
                                className={`min-h-[44px] cursor-pointer rounded-sm border px-2.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark ${
                                  selected
                                    ? "border-[#1C1917] bg-[#1C1917] text-[#FAF5EC]"
                                    : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
                                }`}
                              >
                                {pct}%
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Tagline</span>
                      <input
                        type="text"
                        value={draft.tagline}
                        onChange={(e) => updateDraft(p.id, { tagline: e.target.value })}
                        className={`${inputCls} min-h-[44px] text-xs`}
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-charcoal-muted">Description</span>
                      <textarea
                        rows={2}
                        value={draft.description}
                        onChange={(e) => updateDraft(p.id, { description: e.target.value })}
                        placeholder="PLA craft details, dimensions, or customisation notes..."
                        className={`${inputCls} text-xs`}
                      />
                    </label>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal">
                          Size Options &amp; Prices
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateDraft(p.id, {
                              sizes: [
                                ...(draft.sizes || []),
                                {
                                  id: `sz-${Date.now().toString(36)}-${(draft.sizes?.length || 0) + 1}`,
                                  label: "Custom Size",
                                  price: 2600,
                                },
                              ],
                            })
                          }
                          className="min-h-[44px] cursor-pointer px-2 text-xs font-bold text-rosegold-dark underline"
                        >
                          + Add Size
                        </button>
                      </div>
                      {(draft.sizes || []).map((sz, idx) => (
                        <div key={`${sz.id}-${idx}`} className="grid grid-cols-12 items-center gap-2">
                          <input
                            type="text"
                            value={sz.label}
                            placeholder="Size label"
                            aria-label={`${draft.title || p.title} size ${idx + 1} label`}
                            onChange={(e) => {
                              const next = [...(draft.sizes || [])];
                              next[idx] = { ...sz, label: e.target.value };
                              updateDraft(p.id, { sizes: next });
                            }}
                            className="col-span-12 min-h-[44px] rounded-sm border border-charcoal/20 bg-white px-2.5 py-1.5 text-xs text-charcoal focus:border-charcoal focus:outline-none focus:ring-2 focus:ring-gold/30 sm:col-span-6"
                          />
                          <input
                            type="number"
                            min={0}
                            value={sz.price ?? ""}
                            placeholder="Price (INR)"
                            aria-label={`${draft.title || p.title} ${sz.label || `size ${idx + 1}`} price in INR`}
                            onChange={(e) => {
                              const next = [...(draft.sizes || [])];
                              next[idx] = {
                                ...sz,
                                price: e.target.value === "" ? null : Number(e.target.value),
                              };
                              updateDraft(p.id, { sizes: next });
                            }}
                            className="col-span-8 min-h-[44px] rounded-sm border border-charcoal/20 bg-white px-2.5 py-1.5 text-xs font-bold text-charcoal focus:border-charcoal focus:outline-none focus:ring-2 focus:ring-gold/30 sm:col-span-4"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (draft.sizes || []).filter((_, i) => i !== idx);
                              updateDraft(p.id, { sizes: next });
                            }}
                            className="col-span-4 min-h-[44px] cursor-pointer rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark sm:col-span-2"
                            aria-label={`Remove ${sz.label}`}
                          >
                            Del
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/10 pt-3">
                      <GoldButton
                        type="button"
                        disabled={busy || isImgUploading}
                        onClick={() => handleSaveProduct(p.id)}
                        className="px-5 py-2 text-xs"
                      >
                        Save Changes
                      </GoldButton>

                      {!isDeleting ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProductId(p.id)}
                          className="min-h-[44px] cursor-pointer rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 text-xs font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                        >
                          Delete Permanently
                        </button>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteProductPermanent(p.id)}
                            className="min-h-[44px] cursor-pointer rounded-sm bg-[#7D2B33] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#622026] disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProductId(null)}
                            className="min-h-[44px] cursor-pointer rounded-sm border border-charcoal/20 bg-white px-4 py-2 text-xs font-bold text-charcoal hover:border-charcoal"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: MEDIA & RETENTION */}
      {activeTab === "retention" && (
        <div className="space-y-6">
          {/* Storage Usage Panel */}
          <div className="rounded-sm border border-charcoal/15 bg-white p-6">
            <h2 className="font-display text-2xl font-bold text-charcoal">
              Media Storage Overview (Cloudflare R2 vs Supabase)
            </h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Active primary storage provider:{" "}
              <strong className="uppercase text-charcoal">
                {storageSummary?.activeProvider || "Auto-failover (Supabase / R2)"}
              </strong>
            </p>

            {storageSummary ? (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {[
                  { label: "Cloudflare R2 (Primary)", info: storageSummary.r2 },
                  { label: "Supabase Storage (Failover / Local)", info: storageSummary.supabase },
                ].map((slot) => {
                  const pct =
                    slot.info.limitBytes > 0
                      ? Math.min(100, Math.round((slot.info.usedBytes / slot.info.limitBytes) * 100))
                      : 0;
                  return (
                    <div key={slot.label} className="rounded-sm border border-charcoal/15 bg-[#FAF7F2] p-4">
                      <div className="flex items-center justify-between text-xs font-bold text-charcoal">
                        <span>{slot.label}</span>
                        <span
                          className={
                            slot.info.configured ? "text-[#1D4E32]" : "text-charcoal-muted"
                          }
                        >
                          {slot.info.configured ? (slot.info.available ? "Configured & Available" : "Quota Full") : "Not Configured"}
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-sm bg-charcoal/10">
                        <div className="h-full bg-[#1C1917]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="mt-2 flex justify-between text-xs text-charcoal-muted">
                        <span>
                          Used: {formatBytes(slot.info.usedBytes)} ({slot.info.objectCount} files)
                        </span>
                        <span>Limit: {formatBytes(slot.info.limitBytes)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-sm bg-[#FAF7F2] p-4 text-xs text-charcoal-muted">
                Live storage usage metrics unavailable in offline cache mode.
              </p>
            )}
          </div>

          {/* 7-Day Post-Delivery Proof Video Cleanup */}
          <div className="rounded-sm border border-charcoal/15 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-charcoal">
                  Expiring 360° Proof Videos (&gt;7 Days Post-Delivery)
                </h2>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Videos from orders delivered more than 7 days ago are automatically cleared daily at 03:00 UTC or via manual run below.
                </p>
              </div>
              <GoldButton
                type="button"
                disabled={busy}
                onClick={handleRun7DayVideoCleanup}
              >
                {busy ? "Running Cleanup..." : "Run 7-Day Video Cleanup"}
              </GoldButton>
            </div>

            {expiredVideos.length === 0 ? (
              <p className="mt-4 rounded-sm bg-[#FAF7F2] p-4 text-xs text-charcoal-muted">
                No expired proof videos waiting for cleanup right now.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-charcoal/10">
                {expiredVideos.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-bold text-charcoal">
                        #{o.id} · {o.title}
                      </p>
                      <p className="text-charcoal-muted">
                        {o.customerName} · Delivered {o.deliveredAt ? new Date(o.deliveredAt).toLocaleDateString("en-IN") : "7+ days ago"}
                      </p>
                    </div>
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex min-h-[44px] items-center rounded-sm border border-charcoal/20 bg-white px-4 py-2 font-bold text-charcoal transition-colors hover:border-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                    >
                      Inspect Order
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 30-Day Reference Photos Cleanup */}
          <div className="rounded-sm border border-charcoal/15 bg-white p-6">
            <h2 className="font-display text-2xl font-bold text-charcoal">
              Orders &gt;30 Days Old with Extra Reference Photos
            </h2>
            <p className="mt-1 text-xs text-charcoal-muted">
              Purge extra uploaded photos while keeping the 1st main recognition photo and emailing the customer.
            </p>

            {purgeablePhotos.length === 0 ? (
              <p className="mt-4 rounded-sm bg-[#FAF7F2] p-4 text-xs text-charcoal-muted">
                No orders older than 30 days currently hold extra reference photos.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-charcoal/10">
                {purgeablePhotos.map((o) => {
                  const isPurging = confirmPurgeOrderId === o.id;
                  return (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                      <div>
                        <p className="font-bold text-charcoal">
                          #{o.id} · {o.title} ({o.photos?.length || 0} photos)
                        </p>
                        <p className="text-charcoal-muted">
                          {o.customerName} ({o.customerEmail || "No email"}) · Created{" "}
                          {new Date(o.createdAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!isPurging ? (
                          <button
                            type="button"
                            onClick={() => setConfirmPurgeOrderId(o.id)}
                            className="min-h-[44px] rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-4 py-2 font-bold text-[#7D2B33] transition-colors hover:bg-[#F3DFDF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
                          >
                            Notify &amp; Purge Extra Photos
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePurgeOrderPhotos(o.id)}
                              className="min-h-[44px] rounded-sm bg-[#7D2B33] px-4 py-2 font-bold text-white transition-colors hover:bg-[#622026] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Confirm Purge (Keep Main Photo)
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmPurgeOrderId(null)}
                              className="min-h-[44px] rounded-sm border border-charcoal/20 bg-white px-4 py-2 font-bold text-charcoal hover:border-charcoal"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Email Customer Modal */}
      {emailModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-email-modal-title"
        >
          <div className="w-full max-w-lg rounded-sm border border-charcoal/20 bg-white p-6">
            <div className="flex items-start justify-between gap-3 border-b border-charcoal/10 pb-4">
              <div>
                <h2 id="admin-email-modal-title" className="font-display text-2xl font-bold text-charcoal">
                  Email Customer
                </h2>
                <p className="text-xs text-charcoal-muted">
                  Order #{emailModalOrder.id} · {emailModalOrder.customerName} (
                  {emailModalOrder.customerEmail || "No email on file"})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailModalOrder(null)}
                className="min-h-[44px] rounded-sm px-3 text-xs font-bold uppercase tracking-wider text-charcoal-muted hover:text-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark"
              >
                Close
              </button>
            </div>

            {emailModalError && (
              <p className="mt-4 rounded-sm border border-[#7D2B33]/30 bg-[#FAEEEE] px-3 py-2 text-xs font-semibold text-[#7D2B33]">
                {emailModalError}
              </p>
            )}

            <form onSubmit={handleSendCustomEmail} className="mt-4 space-y-4">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-charcoal">Subject</span>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className={`${inputCls} min-h-[44px] text-xs`}
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-charcoal">Message</span>
                <textarea
                  rows={4}
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                  className={`${inputCls} text-xs`}
                  required
                />
              </label>

              <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                <GhostButton type="button" onClick={() => setEmailModalOrder(null)}>
                  Cancel
                </GhostButton>
                <GoldButton
                  type="submit"
                  disabled={sendingEmail || !emailModalOrder.customerEmail}
                >
                  {sendingEmail ? "Sending..." : "Send Email via Resend"}
                </GoldButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
