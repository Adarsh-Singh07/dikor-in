"use client";

import type { Order } from "@/lib/types";

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayFailedResponse {
  error?: {
    code?: string;
    description?: string;
    source?: string;
    step?: string;
    reason?: string;
    metadata?: {
      order_id?: string;
      payment_id?: string;
    };
  };
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    backdropclose?: boolean;
  };
}

export interface RazorpayInstance {
  open: () => void;
  close?: () => void;
  on: (
    event: "payment.failed",
    handler: (response: RazorpayFailedResponse) => void
  ) => void;
}

export interface RazorpayConstructor {
  new (options: RazorpayCheckoutOptions): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function injectFreshRazorpayScript(timeoutMs = 12000): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;

    const timer = window.setTimeout(() => {
      cleanup();
      script.remove();
      reject(new Error("Timed out loading Razorpay Checkout. Check your network connection."));
    }, timeoutMs);

    const onLoad = () => {
      cleanup();
      if (window.Razorpay) resolve();
      else reject(new Error("Razorpay Checkout script failed to initialize"));
    };

    const onError = () => {
      cleanup();
      script.remove();
      reject(new Error("Could not load Razorpay Checkout. Check your network connection or ad blocker."));
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
    };

    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    document.body.appendChild(script);
  });
}

export function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout can only open in a browser"));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${RAZORPAY_SCRIPT_SRC}"]`
    );

    if (existing) {
      let finished = false;
      const retryFresh = () => {
        if (finished) return;
        finished = true;
        existing.removeEventListener("load", onLoad);
        existing.removeEventListener("error", onError);
        window.clearTimeout(waitTimer);
        if (window.Razorpay) {
          resolve();
          return;
        }
        existing.remove();
        injectFreshRazorpayScript().then(resolve, reject);
      };

      const onLoad = () => {
        if (finished) return;
        finished = true;
        existing.removeEventListener("load", onLoad);
        existing.removeEventListener("error", onError);
        window.clearTimeout(waitTimer);
        if (window.Razorpay) resolve();
        else {
          existing.remove();
          injectFreshRazorpayScript().then(resolve, reject);
        }
      };

      const onError = () => {
        retryFresh();
      };

      // If <Script> in layout already errored/finished before click, its events will never fire again;
      // fall back to a fresh script injection after a short wait instead of hanging forever.
      const waitTimer = window.setTimeout(retryFresh, 2500);
      existing.addEventListener("load", onLoad);
      existing.addEventListener("error", onError);
      return;
    }

    injectFreshRazorpayScript().then(resolve, reject);
  });
}

export type RazorpayFlowResult =
  | {
      status: "success";
      order?: Order;
      razorpay_order_id: string;
      razorpay_payment_id: string;
    }
  | {
      status: "cancelled";
      message: string;
    }
  | {
      status: "failed";
      message: string;
    };

export interface StartRazorpayCheckoutParams {
  amountPaise: number;
  currency?: string;
  receipt?: string;
  description: string;
  orderId?: string;
  paymentType?: "advance" | "balance";
  trackingToken?: string;
  customerName?: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
}

export async function startRazorpayCheckout(
  params: StartRazorpayCheckoutParams
): Promise<RazorpayFlowResult> {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim();
  if (!keyId) {
    return {
      status: "failed",
      message: "Razorpay public key is not configured.",
    };
  }

  let createRes: Response;
  try {
    createRes = await fetch("/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: params.currency || "INR",
        receipt: params.receipt,
        orderId: params.orderId,
        paymentType: params.paymentType,
        trackingToken: params.trackingToken,
      }),
    });
  } catch (err) {
    return {
      status: "failed",
      message:
        err instanceof Error
          ? err.message
          : "Network error while creating payment order.",
    };
  }

  const createData = (await createRes.json().catch(() => ({}))) as {
    order_id?: string;
    amount?: number;
    currency?: string;
    error?: string;
  };

  if (!createRes.ok || !createData.order_id) {
    return {
      status: "failed",
      message: createData.error || `Could not initiate payment (${createRes.status})`,
    };
  }

  try {
    await loadRazorpayScript();
  } catch (err) {
    return {
      status: "failed",
      message:
        err instanceof Error
          ? err.message
          : "Could not load Razorpay Checkout script.",
    };
  }

  const RazorpayCtor = window.Razorpay;
  if (!RazorpayCtor) {
    return {
      status: "failed",
      message: "Razorpay Checkout failed to initialize in this browser.",
    };
  }

  return new Promise<RazorpayFlowResult>((resolve) => {
    let settled = false;
    let lastFailureMessage = "";

    const rzp = new RazorpayCtor({
      key: keyId,
      amount: createData.amount ?? params.amountPaise,
      currency: createData.currency || params.currency || "INR",
      name: "DIKOR Atelier",
      description: params.description,
      order_id: createData.order_id!,
      prefill: {
        ...(params.customerName ? { name: params.customerName } : {}),
        ...(params.customerEmail ? { email: params.customerEmail } : {}),
        ...(params.customerPhone ? { contact: params.customerPhone } : {}),
      },
      notes: {
        ...(params.orderId ? { orderId: params.orderId } : {}),
        ...(params.paymentType ? { paymentType: params.paymentType } : {}),
      },
      theme: {
        color: "#C5A059",
      },
      handler: async (response: RazorpaySuccessResponse) => {
        if (settled) return;
        try {
          const verifyRes = await fetch("/api/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
              orderId: params.orderId,
              paymentType: params.paymentType,
              trackingToken: params.trackingToken,
            }),
          });

          const verifyData = (await verifyRes.json().catch(() => ({}))) as {
            success?: boolean;
            verified?: boolean;
            order?: Order;
            error?: string;
          };

          settled = true;
          if (!verifyRes.ok || !verifyData.verified) {
            resolve({
              status: "failed",
              message:
                verifyData.error ||
                "Payment signature verification failed. Please contact support if money was debited.",
            });
            return;
          }

          resolve({
            status: "success",
            order: verifyData.order,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
          });
        } catch (err) {
          settled = true;
          resolve({
            status: "failed",
            message:
              err instanceof Error
                ? err.message
                : "Network error while verifying payment.",
          });
        }
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          if (lastFailureMessage) {
            resolve({
              status: "failed",
              message: lastFailureMessage,
            });
          } else {
            resolve({
              status: "cancelled",
              message: "Payment cancelled. You can try again whenever you are ready.",
            });
          }
        },
      },
    });

    rzp.on("payment.failed", (response: RazorpayFailedResponse) => {
      const desc =
        response?.error?.description ||
        response?.error?.reason ||
        "Payment failed inside Razorpay checkout.";
      lastFailureMessage = desc;
    });

    try {
      rzp.open();
    } catch (err) {
      if (!settled) {
        settled = true;
        resolve({
          status: "failed",
          message:
            err instanceof Error
              ? err.message
              : "Could not open Razorpay Checkout modal.",
        });
      }
    }
  });
}
