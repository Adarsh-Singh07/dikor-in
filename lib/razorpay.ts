import crypto from "crypto";
import Razorpay from "razorpay";

export class RazorpayAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RazorpayAuthError";
  }
}

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  return {
    keyId,
    keySecret,
    isConfigured: Boolean(keyId && keySecret),
  };
}

export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayConfig();
  if (!keyId || !keySecret) {
    throw new RazorpayAuthError("Razorpay API credentials are not configured");
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

export function computeRazorpaySignature(orderId: string, paymentId: string, keySecret: string): string {
  return crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret ?? getRazorpayConfig().keySecret;
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }

  const expected = computeRazorpaySignature(params.orderId, params.paymentId, secret);
  const received = params.signature.trim().toLowerCase();

  if (expected.length !== received.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(received, "utf8"));
  } catch {
    return false;
  }
}

export function isRazorpayAuthFailure(error: unknown): boolean {
  if (error instanceof RazorpayAuthError) return true;
  if (!error || typeof error !== "object") return false;

  const errObj = error as {
    statusCode?: number;
    error?: { code?: string; description?: string };
  };

  if (errObj.statusCode === 401) return true;
  const desc = errObj.error?.description?.toLowerCase() || "";
  return desc.includes("authentication failed") || desc.includes("invalid key");
}
