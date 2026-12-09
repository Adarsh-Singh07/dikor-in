import { NextRequest } from "next/server";
import { err } from "@/lib/api-lib";

// Legacy Easebuzz/direct payment endpoint retired in favor of signed Razorpay Checkout
export async function POST(_req: NextRequest) {
  return err(
    "This legacy payment endpoint is retired. Use Razorpay Checkout via /api/create-order and /api/verify-payment.",
    410
  );
}
