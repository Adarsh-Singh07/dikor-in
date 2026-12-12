import { Logo } from "./ui";

interface BrandLogoProps {
  variant?: "full" | "mark" | "compact" | "invoice";
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
  href?: string;
  theme?: "light" | "dark" | "print";
}

export function DikorSeal({
  size = 48,
  theme = "light",
}: {
  size?: number;
  theme?: "light" | "dark" | "print";
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/dikor-mark.png"
      alt="DIKOR Emblem"
      width={size}
      height={size}
      className={`shrink-0 rounded-md object-cover ${
        theme === "dark" ? "ring-1 ring-[#FAF5EC]/25" : "ring-1 ring-[#1C1917]/15"
      }`}
      draggable={false}
    />
  );
}

export default function BrandLogo({
  variant = "full",
  className = "",
  size = "md",
  href = "/",
  theme = "light",
}: BrandLogoProps) {
  void size;

  if (href === "" || variant === "invoice") {
    return (
      <span className={`inline-flex items-center gap-3 ${className}`}>
        <DikorSeal size={48} theme={theme} />
        {variant !== "mark" && (
          <span className="leading-tight">
            <span className="block font-grotesk text-2xl font-extrabold tracking-[0.08em] text-charcoal">
              DIKOR
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-dark">
              A Brand of Qanimo
            </span>
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex ${className}`}>
      <Logo compact={variant === "mark"} dark={theme === "dark"} />
    </span>
  );
}
