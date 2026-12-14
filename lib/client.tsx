"use client";
// Shared client helpers: auth context + api fetch + file->dataURL.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface Me {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  city?: string;
  pincode?: string;
  address?: string;
  role: "customer" | "admin";
}

const AuthCtx = createContext<{ me: Me | null; loading: boolean; refresh: () => void }>({
  me: null,
  loading: true,
  refresh: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = () => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMe(d?.user ?? null))
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    // Recover implicit #access_token= fragments if Supabase OAuth landed directly on a page
    if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const accessToken = params.get("access_token");
      if (accessToken) {
        fetch("/api/auth/google", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ access_token: accessToken }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then(() => {
            window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
          })
          .catch(() => {})
          .finally(refresh);
        return;
      }
    }
    refresh();
  }, []);
  return <AuthCtx.Provider value={{ me, loading, refresh }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

export async function api<T = any>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 413) {
      throw new Error(
        data.error ||
          "Uploaded files exceed the 4.5 MB server upload limit. Please keep fewer/smaller photos."
      );
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(new Error("Could not read file"));
    r.readAsDataURL(file);
  });
}

function compressImageToDataURL(
  file: File,
  maxDimension = 1200,
  maxTargetChars = 280 * 1024
): Promise<string> {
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
          reject(new Error("Canvas context unavailable"));
          return;
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > maxTargetChars && quality > 0.42) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        if (dataUrl.length > maxTargetChars) {
          const smallW = Math.max(1, Math.round(width * 0.72));
          const smallH = Math.max(1, Math.round(height * 0.72));
          canvas.width = smallW;
          canvas.height = smallH;
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, smallW, smallH);
          ctx.drawImage(img, 0, 0, smallW, smallH);
          dataUrl = canvas.toDataURL("image/jpeg", 0.68);
        }

        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image"));
    };

    img.src = objectUrl;
  });
}

export async function fileToDataURL(file: File, maxBytes = 10 * 1024 * 1024): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error(`File too large (max ${Math.round(maxBytes / 1024 / 1024)} MB)`);
  }

  if (
    file.type.startsWith("image/") &&
    file.type !== "image/svg+xml" &&
    typeof document !== "undefined"
  ) {
    try {
      return await compressImageToDataURL(file);
    } catch {
      if (file.size > 1.5 * 1024 * 1024) {
        throw new Error("Could not compress this image format. Please upload a JPG or PNG photo.");
      }
    }
  }

  return readAsDataURL(file);
}

export const WHATSAPP_URL = "https://wa.me/919878070123";
export const INSTAGRAM_URL = "https://www.instagram.com/dikor_in/";
