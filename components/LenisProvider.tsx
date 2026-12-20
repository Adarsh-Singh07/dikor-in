"use client";

export default function LenisProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function scrollToId(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "instant" : "smooth" });
}
