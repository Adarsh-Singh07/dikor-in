"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";

function RedirectToOrderPayment() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get("orderId");

  useEffect(() => {
    router.replace(orderId ? `/dashboard/orders/${orderId}` : "/order");
  }, [orderId, router]);

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4 text-sm text-charcoal-muted">
      Redirecting to Razorpay Checkout...
    </div>
  );
}

export default function PaymentGatewayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-cream flex items-center justify-center">
          Redirecting...
        </div>
      }
    >
      <RedirectToOrderPayment />
    </Suspense>
  );
}
