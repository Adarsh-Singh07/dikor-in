import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABELS, type OrderStatus } from "@/lib/types";

/**
 * Primary DIKOR Brand Mark: official square PNG emblem featuring the cream
 * serif D with carved dog & cat negative-space silhouette over a brushed gold
 * plinth rule on deep espresso ground.
 */
export function Logo({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  return (
    <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 group sm:gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/dikor-mark.png"
        alt="DIKOR"
        width={44}
        height={44}
        className={`h-9 w-9 shrink-0 rounded-md object-cover sm:h-11 sm:w-11 ${
          dark ? "ring-1 ring-[#FAF5EC]/20" : "ring-1 ring-[#1C1917]/15"
        }`}
        draggable={false}
      />
      {!compact && (
        <span className="leading-tight">
          <span
            className={`block font-grotesk text-lg font-extrabold tracking-[0.08em] sm:text-2xl ${
              dark ? "text-cream" : "text-charcoal"
            }`}
          >
            DIKOR
          </span>
          <span
            className={`block text-[10px] font-semibold uppercase tracking-[0.22em] ${
              dark ? "text-gold-light/85" : "text-charcoal-muted"
            }`}
          >
            dikor.in
          </span>
        </span>
      )}
    </Link>
  );
}

export function GoldButton({
  children,
  className = "",
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={disabled}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-charcoal px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-cream transition-colors duration-150 hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  children,
  className = "",
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={disabled}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-charcoal/20 bg-white px-5 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-charcoal transition-colors duration-150 hover:border-charcoal hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-dark focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  sub,
  align = "left",
  as: Tag = "h2",
}: {
  eyebrow?: string;
  title: ReactNode;
  sub?: string;
  align?: "center" | "left";
  as?: "h1" | "h2" | "h3";
}) {
  const a = align === "center" ? "text-center mx-auto" : "text-left";
  return (
    <div className={`mb-10 max-w-2xl ${a}`}>
      {eyebrow && (
        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.24em] text-gold-dark">
          {eyebrow}
        </p>
      )}
      <Tag className="font-display text-3xl leading-tight text-charcoal sm:text-4xl md:text-5xl">
        {title}
      </Tag>
      {sub && <p className="mt-3 text-sm leading-relaxed text-charcoal-soft sm:text-base">{sub}</p>}
      <div className={`mt-5 h-px w-20 bg-gold ${align === "center" ? "mx-auto" : ""}`} />
    </div>
  );
}

const PILL: Record<OrderStatus, string> = {
  photos_received: "bg-cream text-charcoal border-charcoal/25",
  advance_pending: "bg-[#F9F3E4] text-[#6D5218] border-[#C9A227]/45",
  advance_paid: "bg-[#EFF5F0] text-[#1D4E32] border-[#1D4E32]/25",
  in_production: "bg-[#F9F3E4] text-[#6D5218] border-[#C9A227]/45",
  approval_shared: "bg-blush text-rosegold-dark border-rosegold/40",
  changes_requested: "bg-[#FAEEEE] text-[#7D2B33] border-[#7D2B33]/30",
  approved: "bg-[#EFF5F0] text-[#1D4E32] border-[#1D4E32]/30",
  balance_pending: "bg-[#F9F3E4] text-[#6D5218] border-[#C9A227]/45",
  balance_paid: "bg-[#EFF5F0] text-[#1D4E32] border-[#1D4E32]/35",
  shipped: "bg-cream-dark text-charcoal border-charcoal/30",
  delivered: "bg-charcoal text-cream border-charcoal",
  cancelled: "bg-[#FAEEEE] text-[#7D2B33] border-[#7D2B33]/30",
};

export function StatusPill({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] ${
        PILL[status] || "bg-cream text-charcoal border-charcoal/20"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABELS[status] || status}
    </span>
  );
}

export function StudioBadge() {
  return null;
}
export const DemoBadge = StudioBadge;

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.18em] text-charcoal-soft">
        {label}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-charcoal-muted">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "min-h-[44px] w-full rounded-sm border border-charcoal/20 bg-white px-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 outline-none transition focus:border-charcoal focus:ring-2 focus:ring-gold/30";
