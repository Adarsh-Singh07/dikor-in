"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Home,
  Images,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PackagePlus,
  ShoppingBag,
  Store,
  UserRound,
  X,
} from "lucide-react";
import DikorChatbot from "./DikorChatbot";
import { Logo } from "./ui";
import { useAuth, api } from "@/lib/client";
import { CART_UPDATED_EVENT, getSavedCartCount } from "@/lib/draft-store";

const SHOP = [
  { href: "/", label: "Home", icon: Home },
  { href: "/order", label: "Order yours", icon: PackagePlus },
  { href: "/how-to-order", label: "How to order", icon: BookOpen },
];
const DISCOVER = [
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/testimonials", label: "Testimonials", icon: MessageSquare },
];
const PROFILE = { href: "/profile", label: "Profile", icon: UserRound };
const ACCOUNT = [PROFILE, { href: "/dashboard", label: "My orders", icon: Package }];
const ADMIN = [
  { href: "/admin", label: "Studio panel", icon: LayoutDashboard },
  { href: "/admin?tab=orders", label: "Orders", icon: Package },
  { href: "/admin?tab=manual", label: "DM order", icon: PackagePlus },
  { href: "/admin?tab=products", label: "Catalog", icon: BookOpen },
  { href: "/", label: "Storefront", icon: Store },
  PROFILE,
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { me, loading, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 24);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  useEffect(() => {
    setOpen(false);
    setCartCount(getSavedCartCount());
    const onCart = (e: Event) => {
      const count = (e as CustomEvent<{ count?: number }>).detail?.count;
      setCartCount(typeof count === "number" ? count : getSavedCartCount());
    };
    window.addEventListener(CART_UPDATED_EVENT, onCart);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCart);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!header.current?.contains(event.target as Node) || (event.target as Element).closest("[data-chat]"))
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    refresh();
    router.push("/");
    setOpen(false);
  };

  const isAdmin = me?.role === "admin";
  const dark = pathname === "/" && !scrolled && !open;
  const shopShortcut = pathname === "/" && scrolled && !isAdmin;
  const inlineHelp = shopShortcut || pathname === "/how-to-order" || pathname === "/size-and-photo-guide";
  const links = isAdmin ? ADMIN : [...SHOP, ...(me ? ACCOUNT : loading ? [] : DISCOVER)];
  const mobileLinks = isAdmin
    ? ADMIN
    : [
        ...(me ? ACCOUNT : []),
        ...SHOP,
        { href: "/size-and-photo-guide", label: "Size & photo guide", icon: Camera },
        ...(!loading && !me ? DISCOVER : []),
      ];
  const access = loading ? null : me ? (
    <button type="button" onClick={logout} className="flex min-h-11 items-center gap-3 px-3 text-sm">
      <LogOut size={16} aria-hidden /> Sign out
    </button>
  ) : (
    <Link href="/auth" className="flex min-h-11 items-center gap-3 px-3 text-sm font-semibold">
      <LogIn size={16} aria-hidden /> Sign in
    </Link>
  );

  return (
    <header
      ref={header}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) setOpen(false);
      }}
      className={`fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)] transition-colors print:hidden ${
        dark ? "bg-charcoal text-cream" : "border-b border-charcoal/10 bg-cream text-charcoal"
      }`}
    >
      <nav
        aria-label="Main"
        className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 md:px-8"
      >
        <div className={shopShortcut ? "max-[379px]:[&_a>span]:hidden" : ""}>
          <Logo dark={dark} />
        </div>
        <div className="hidden gap-5 lg:flex">
          {links.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={`inline-flex min-h-11 items-center whitespace-nowrap text-sm font-medium hover:underline underline-offset-4 ${
                pathname === href ? (dark ? "text-gold-light" : "text-rosegold-dark") : ""
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          {shopShortcut && (
            <Link
              href="/order"
              className="inline-flex min-h-11 items-center rounded-lg bg-charcoal px-3 text-xs font-semibold text-cream lg:hidden"
            >
              Order now
            </Link>
          )}
          <DikorChatbot inline={inlineHelp} />
          {!isAdmin && !pathname.startsWith("/admin") && (
            <Link
              href="/order?view=cart"
              aria-label={`Cart (${cartCount} items)`}
              className="relative inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full hover:bg-gold/10"
            >
              <ShoppingBag size={19} aria-hidden />
              <span className="hidden text-sm lg:block">Cart</span>
              {cartCount > 0 && (
                <span className="absolute right-0 top-0 min-w-4 rounded-full bg-gold-light px-1 text-center text-[10px] font-bold leading-4 text-charcoal lg:static">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          )}
          <div className="hidden lg:block">{access}</div>
          <button
            ref={toggle}
            type="button"
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-gold/10 lg:hidden"
            onClick={() => setOpen(!open)}
            aria-controls="mobile-menu"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X size={21} aria-hidden /> : <Menu size={21} aria-hidden />}
          </button>
        </div>
      </nav>
      {open && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="absolute right-3 top-full grid max-h-[calc(100dvh-5rem-env(safe-area-inset-top))] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-xl border border-charcoal/10 bg-cream p-2 shadow-xl lg:hidden"
        >
          {me && <p className="truncate px-3 py-2 text-sm font-bold">{me.name || "My account"}</p>}
          {mobileLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium hover:bg-cream-dark aria-[current=page]:bg-charcoal aria-[current=page]:text-cream"
            >
              <Icon size={16} aria-hidden /> {label}
            </Link>
          ))}
          <div className="mt-1 border-t border-charcoal/10">{access}</div>
        </nav>
      )}
    </header>
  );
}
