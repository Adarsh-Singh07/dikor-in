"use client";

import { useState } from "react";
import { GoldButton } from "@/components/ui";
import {
  startRazorpayCheckout,
  type RazorpayFlowResult,
  type StartRazorpayCheckoutParams,
} from "@/lib/razorpay-client";

interface RazorpayCheckoutButtonProps extends StartRazorpayCheckoutParams {
  label: string;
  busyLabel?: string;
  disabled?: boolean;
  className?: string;
  onStart?: () => void;
  onSuccess?: (result: Extract<RazorpayFlowResult, { status: "success" }>) => void;
  onCancel?: (message: string) => void;
  onError?: (message: string) => void;
}

export default function RazorpayCheckoutButton({
  label,
  busyLabel = "Opening Razorpay...",
  disabled = false,
  className = "",
  onStart,
  onSuccess,
  onCancel,
  onError,
  ...checkoutParams
}: RazorpayCheckoutButtonProps) {
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    if (disabled || busy) return;
    setBusy(true);
    onStart?.();
    try {
      const result = await startRazorpayCheckout(checkoutParams);
      if (result.status === "success") {
        onSuccess?.(result);
      } else if (result.status === "cancelled") {
        onCancel?.(result.message);
      } else {
        onError?.(result.message);
      }
    } catch (err) {
      onError?.(
        err instanceof Error ? err.message : "Could not launch Razorpay checkout"
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <GoldButton
      type="button"
      disabled={disabled || busy}
      className={className}
      onClick={handleClick}
    >
      {busy ? busyLabel : label}
    </GoldButton>
  );
}
