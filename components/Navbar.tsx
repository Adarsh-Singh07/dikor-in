"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ShoppingBag, User } from "lucide-react";
import { Logo } from "./ui";
import { useAuth, api } from "@/lib/client";
import { CART_UPDATED_EVENT, getSavedCartCount } from "@/lib/draft-store";

const CUSTOMER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/order", label: "Order Yours" },
  { href: "/how-to-order", label: "How to Order" },
  { href: "/gallery", label: "Gallery" },
  { href: "/testimonials", label: "Testimonials" },
];

const ADMIN_LINKS = [
  { href: "/admin", label: "Studio Panel" },
  { href: "/admin?tab=orders", label: "Orders" },
  { href: "/admin?tab=manual", label: "DM Order" },
  { href: "/admin?tab=products", label: "Catalog" },
  { href: "/", label: "Storefront" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { me, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  useEffect(() => {
    setCartCount(getSavedCartCount());
    const onCart = (e: Event) => {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === "number") {
        setCartCount(detail.count);
      } else {
        setCartCount(getSavedCartCount());
      }
    };
    window.addEventListener(CART_UPDATED_EVENT, onCart);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCart);
  }, [pathname]);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    refresh();
    router.push("/");
    setOpen(false);
  };

  const isAdmin = me?.role === "admin";
  const hideCart = isAdmin || pathname.startsWith("/admin");
  const navLinks = isAdmin ? ADMIN_LINKS : CUSTOMER_LINKS;
  const isHome = pathname === "/";
  const onDark = isHome && !scrolled;
  const linkCls = (active: boolean) =>
    `text-sm font-medium tracking-wide transition-colors whitespace-nowrap ${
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
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
        <Logo dark={onDark} />

        <div className="hidden items-center gap-6 lg:flex">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`inline-flex min-h-[44px] items-center ${linkCls(pathname === l.href)}`}
            >
              {l.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-3 lg:flex">
          {!hideCart && (
            <Link
              href="/order?view=cart#cart"
              aria-label={`Cart (${cartCount} items)`}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border px-3 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98] ${
                onDark
                  ? "border-cream/25 bg-cream/10 text-cream hover:border-gold-light"
                  : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
              }`}
            >
              <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden />
              <span>Cart</span>
              {cartCount > 0 && (
                <span
                  className={`ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-sm px-1 text-[11px] font-bold ${
                    onDark ? "bg-gold text-charcoal" : "bg-charcoal text-cream"
                  }`}
                >
                  {cartCount}
                </span>
              )}
            </Link>
          )}

          {me ? (
            <div className="flex items-center gap-3">
              {!isAdmin && (
                <Link
                  href="/dashboard"
                  className={`inline-flex min-h-[44px] items-center ${linkCls(pathname === "/dashboard")}`}
                >
                  My Orders
                </Link>
              )}
              <Link
                href="/profile"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border px-3 text-xs font-semibold transition active:scale-[0.98] ${
                  onDark
                    ? "border-cream/25 bg-cream/10 text-cream hover:border-gold-light"
                    : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
                }`}
              >
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{isAdmin ? "Admin Profile" : me.name ? me.name.split(" ")[0] : "Profile"}</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className={`min-h-[44px] cursor-pointer px-2 text-xs font-semibold uppercase tracking-wider active:scale-[0.98] ${
                  onDark ? "text-cream/70 hover:text-cream" : "text-charcoal-muted hover:text-charcoal"
                }`}
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className={`inline-flex min-h-[44px] items-center rounded-sm border px-4 text-xs font-bold uppercase tracking-wider transition active:scale-[0.98] ${
                onDark
                  ? "border-cream/30 text-cream hover:border-gold-light"
                  : "border-charcoal/20 bg-white text-charcoal hover:border-charcoal"
              }`}
            >
              Sign in
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!hideCart && (
            <Link
              href="/order?view=cart#cart"
              aria-label={`Cart (${cartCount} items)`}
              className={`inline-flex h-11 items-center gap-1.5 rounded-sm border px-3 text-xs font-bold ${
                onDark ? "border-cream/30 text-cream" : "border-charcoal/20 bg-white/90 text-charcoal"
              }`}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              {cartCount > 0 && <span>{cartCount}</span>}
            </Link>
          )}
          <button
            type="button"
            className={`grid h-11 w-11 place-items-center rounded-sm border ${
              onDark ? "border-cream/30 text-cream" : "border-charcoal/20 bg-white/90 text-charcoal"
            }`}
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label={open ? "Close Navigation Menu" : "Open Navigation Menu"}
          >
            <span className="text-lg leading-none">{open ? "✕" : "☰"}</span>
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-charcoal/10 bg-cream px-5 py-4 shadow-md lg:hidden">
          <div className="flex flex-col space-y-1">
            {navLinks.map((l) => (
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
                {!isAdmin && (
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center rounded-sm px-3 text-sm font-semibold text-charcoal hover:bg-cream-dark"
                  >
                    My Orders
                  </Link>
                )}
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center rounded-sm px-3 text-sm font-semibold text-charcoal hover:bg-cream-dark"
                >
                  {isAdmin ? "Admin Profile" : "Edit Profile"}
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
