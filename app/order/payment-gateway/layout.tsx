import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Checkout Payment",
  robots: { index: false, follow: false },
};

export default function PaymentGatewayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
