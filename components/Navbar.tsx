"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./ui";
import { useAuth, api } from "@/lib/client";

const LINKS = [
  { href: "/order", label: "Order Keepsake" },
  { href: "/gallery", label: "Gallery" },
  { href: "/how-it-works", label: "Craft Process" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { me, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    refresh();
    router.push("/");
    setOpen(false);
  };

  const isHome = pathname === "/";
  const onDark = isHome && !scrolled;
  const linkCls = (active: boolean) =>
    `text-sm font-medium tracking-wide transition-colors ${
      active
        ? onDark
          ? "text-gold-light"
          : "text-rosegold-dark"
        : onDark
          ? "text-cream/85 hover:text-gold-light"
          : "text-charcoal-soft hover:text-charcoal"
    }`;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 print:hidden ${
        scrolled ? "border-b border-charcoal/10 bg-cream/95 backdrop-blur-sm" : "bg-transparent"
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-8">
        <Logo dark={onDark} />
        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`inline-flex min-h-[44px] items-center ${linkCls(pathname === l.href)}`}
            >
              {l.label}
            </Link>
          ))}

          {me ? (
            <div className="flex items-center gap-4">
              <Link
                href={me.role === "admin" ? "/admin" : "/dashboard"}
                className={`inline-flex min-h-[44px] items-center ${linkCls(
                  pathname === (me.role === "admin" ? "/admin" : "/dashboard")
                )}`}
              >
                {me.role === "admin" ? "Studio Panel" : "My Orders"}
              </Link>
              <button
                type="button"
                onClick={logout}
                className={`min-h-[44px] text-sm font-medium ${
                  onDark ? "text-cream/70 hover:text-cream" : "text-charcoal-muted hover:text-charcoal"
                }`}
              >
                Sign out
              </button>
              <span
                className={`rounded-sm border px-3 py-1 text-xs font-semibold ${
                  onDark
                    ? "border-cream/25 bg-cream/10 text-cream"
                    : "border-charcoal/15 bg-white text-charcoal"
                }`}
              >
                {me.name ? me.name.split(" ")[0] : "Account"}
              </span>
            </div>
          ) : (
            <Link href="/auth" className={`inline-flex min-h-[44px] items-center ${linkCls(pathname === "/auth")}`}>
              Sign in
            </Link>
          )}
        </div>

        <button
          type="button"
          className={`grid h-11 w-11 place-items-center rounded-sm border md:hidden ${
            onDark ? "border-cream/30 text-cream" : "border-charcoal/20 bg-white/80 text-charcoal"
          }`}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? "Close Navigation Menu" : "Open Navigation Menu"}
        >
          <span className="text-lg leading-none">{open ? "✕" : "☰"}</span>
        </button>
      </nav>

      {open && (
        <div className="border-t border-charcoal/10 bg-cream px-5 py-4 shadow-md md:hidden">
          <div className="flex flex-col space-y-1">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`flex min-h-[44px] items-center rounded-sm px-3 text-sm font-semibold transition ${
                  pathname === l.href ? "bg-charcoal text-cream" : "text-charcoal hover:bg-cream-dark"
                }`}
              >
                {l.label}
              </Link>
            ))}

            {me ? (
              <>
                <Link
                  href={me.role === "admin" ? "/admin" : "/dashboard"}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center rounded-sm px-3 text-sm font-semibold text-charcoal hover:bg-cream-dark"
                >
                  {me.role === "admin" ? "Studio Panel" : "My Orders"}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="flex min-h-[44px] items-center rounded-sm px-3 text-left text-sm font-semibold text-charcoal-muted hover:bg-cream-dark"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                onClick={() => setOpen(false)}
                className="flex min-h-[44px] items-center rounded-sm px-3 text-sm font-semibold text-charcoal hover:bg-cream-dark"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
