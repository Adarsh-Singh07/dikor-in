"use client";

export type RequiredAngleKey = "front" | "leftSide" | "rightSide" | "tail";

export interface DraftPhotoItem {
  id: string;
  url: string;
  key?: string;
  provider?: string;
  name?: string;
  localBlobId?: string;
}

export interface DraftPhotos {
  front: DraftPhotoItem | null;
  leftSide: DraftPhotoItem | null;
  rightSide: DraftPhotoItem | null;
  tail: DraftPhotoItem | null;
  extras: DraftPhotoItem[];
}

export interface DraftCartItem {
  id: string;
  productId: string;
  title: string;
  category: "Dogs" | "Cats" | "Gifting";
  sizeId: string;
  sizeLabel: string;
  quantity: number;
  unitPrice: number;
  advancePct: number;
  subjectName: string;
  tagText: string;
  notes: string;
  imageUrl?: string;
}

export interface OrderDraft {
  version: number;
  updatedAt: number;
  category: "Dogs" | "Cats" | "Gifting";
  productId: string;
  sizeId: string;
  photos: DraftPhotos;
  cartItems: DraftCartItem[];
  customerAdvancePct: number;
  name: string;
  tagText: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  city: string;
  pincode: string;
  notes: string;
  step: number;
}

const DRAFT_STORAGE_KEY = "dikor_order_draft_v2";
const IDB_NAME = "dikor_draft_db";
const IDB_STORE = "blobs";
const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const CART_UPDATED_EVENT = "dikor:cart-updated";

function emitCartCount(count: number) {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT, { detail: { count } }));
  } catch {
    // ignore
  }
}

export function getSavedCartCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Partial<OrderDraft>;
    if (!Array.isArray(parsed?.cartItems)) return 0;
    return parsed.cartItems.reduce((sum, it) => sum + Math.max(1, Number(it?.quantity) || 1), 0);
  } catch {
    return 0;
  }
}

export function createEmptyDraftPhotos(): DraftPhotos {
  return {
    front: null,
    leftSide: null,
    rightSide: null,
    tail: null,
    extras: [],
  };
}

function openDraftDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putBlobValue(id: string, value: string): Promise<void> {
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function getBlobValue(id: string): Promise<string | null> {
  const db = await openDraftDb();
  if (!db) return null;
  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => {
        const res = typeof req.result === "string" ? req.result : null;
        db.close();
        resolve(res);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function clearAllBlobs(): Promise<void> {
  const db = await openDraftDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function dehydratePhotoItem(item: DraftPhotoItem | null): Promise<DraftPhotoItem | null> {
  if (!item) return null;
  if (item.url && !item.url.startsWith("data:")) {
    return {
      id: item.id,
      url: item.url,
      key: item.key,
      provider: item.provider,
      name: item.name,
    };
  }
  if (item.url && item.url.startsWith("data:")) {
    const blobId = item.localBlobId || `blob_${item.id}`;
    await putBlobValue(blobId, item.url);
    return {
      id: item.id,
      url: "",
      key: item.key,
      provider: item.provider,
      name: item.name,
      localBlobId: blobId,
    };
  }
  return item;
}

async function hydratePhotoItem(item: DraftPhotoItem | null): Promise<DraftPhotoItem | null> {
  if (!item) return null;
  if (item.url) return item;
  if (item.localBlobId) {
    const restored = await getBlobValue(item.localBlobId);
    if (restored) {
      return { ...item, url: restored };
    }
    return null;
  }
  return null;
}

export async function saveDraft(draft: Omit<OrderDraft, "version" | "updatedAt">): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const [front, leftSide, rightSide, tail, extras] = await Promise.all([
      dehydratePhotoItem(draft.photos.front),
      dehydratePhotoItem(draft.photos.leftSide),
      dehydratePhotoItem(draft.photos.rightSide),
      dehydratePhotoItem(draft.photos.tail),
      Promise.all((draft.photos.extras || []).map((e) => dehydratePhotoItem(e))),
    ]);

    const cartItems = Array.isArray(draft.cartItems) ? draft.cartItems : [];

    const payload: OrderDraft = {
      ...draft,
      cartItems,
      version: 2,
      updatedAt: Date.now(),
      photos: {
        front,
        leftSide,
        rightSide,
        tail,
        extras: extras.filter((x): x is DraftPhotoItem => Boolean(x)),
      },
    };

    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
    emitCartCount(cartItems.reduce((sum, it) => sum + Math.max(1, it.quantity || 1), 0));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export async function loadDraft(): Promise<OrderDraft | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OrderDraft>;
    if (!parsed || (parsed.version !== 2 && parsed.version !== 3)) return null;
    if (typeof parsed.updatedAt === "number" && Date.now() - parsed.updatedAt > DRAFT_MAX_AGE_MS) {
      await clearDraft();
      return null;
    }

    const rawPhotos = parsed.photos || createEmptyDraftPhotos();
    const [front, leftSide, rightSide, tail, extras] = await Promise.all([
      hydratePhotoItem(rawPhotos.front || null),
      hydratePhotoItem(rawPhotos.leftSide || null),
      hydratePhotoItem(rawPhotos.rightSide || null),
      hydratePhotoItem(rawPhotos.tail || null),
      Promise.all((rawPhotos.extras || []).map((e) => hydratePhotoItem(e))),
    ]);

    const cartItems: DraftCartItem[] = Array.isArray(parsed.cartItems)
      ? parsed.cartItems.filter((it): it is DraftCartItem => Boolean(it && typeof it.title === "string"))
      : [];

    return {
      version: 2,
      updatedAt: parsed.updatedAt || Date.now(),
      category:
        parsed.category === "Cats" || parsed.category === "Gifting" ? parsed.category : "Dogs",
      productId: typeof parsed.productId === "string" ? parsed.productId : "",
      sizeId: typeof parsed.sizeId === "string" ? parsed.sizeId : "dog-5",
      photos: {
        front,
        leftSide,
        rightSide,
        tail,
        extras: extras.filter((x): x is DraftPhotoItem => Boolean(x)),
      },
      cartItems,
      customerAdvancePct:
        typeof parsed.customerAdvancePct === "number" &&
        parsed.customerAdvancePct >= 70 &&
        parsed.customerAdvancePct <= 100
          ? Math.round(parsed.customerAdvancePct)
          : 75,
      name: typeof parsed.name === "string" ? parsed.name : "",
      tagText: typeof parsed.tagText === "string" ? parsed.tagText : "",
      ownerName: typeof parsed.ownerName === "string" ? parsed.ownerName : "",
      ownerEmail: typeof parsed.ownerEmail === "string" ? parsed.ownerEmail : "",
      ownerPhone: typeof parsed.ownerPhone === "string" ? parsed.ownerPhone : "",
      city: typeof parsed.city === "string" ? parsed.city : "",
      pincode: typeof parsed.pincode === "string" ? parsed.pincode : "",
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
      step: typeof parsed.step === "number" && parsed.step >= 1 && parsed.step <= 5 ? parsed.step : 1,
    };
  } catch {
    return null;
  }
}

export async function clearDraft(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    emitCartCount(0);
  } catch {
    // ignore
  }
  await clearAllBlobs();
}
