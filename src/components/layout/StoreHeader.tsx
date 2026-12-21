"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  Compass,
  Heart,
  LayoutGrid,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  ShieldCheck,
  ShoppingCart,
  Smile,
  Star,
  Store,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn, formatLKR } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Discover" },
  { href: "/shop", label: "Marketplace" },
  { href: "/shop?flash=true", label: "Drops", icon: Zap },
  { href: "/stores", label: "Stores" },
  { href: "/orders", label: "Track" },
];

function DesktopNavPills() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isFlashRoute =
    pathname === "/shop" && searchParams.get("flash") === "true";

  return (
    <nav className="hidden xl:flex items-center gap-1 bg-[#F2F9FD] p-1 rounded-xl border border-[#22A8E3]/10">
      {NAV_LINKS.map((link) => {
        const isActive =
          link.href === "/shop?flash=true"
            ? isFlashRoute
            : link.href === "/shop"
            ? pathname === "/shop" && !isFlashRoute
            : pathname === link.href;
        const Icon = link.icon;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
              isActive
                ? "bg-[#091322] text-white shadow-sm"
                : "text-slate-600 hover:text-[#091322] hover:bg-white/80"
            )}
          >
            {Icon && (
              <Icon className="w-3 h-3 text-[#22A8E3] fill-current" />
            )}
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function StoreHeader() {
  const router = useRouter();
  const {
    settings,
    categories,
    cartCount,
    cartSubtotal,
    wishlist,
    customerUnreadCount,
    setCartOpen,
    setSearchOpen,
    currentUser,
    signOut,
  } = useMarketplace();

  const [catMenuOpen, setCatMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = NAV_LINKS;

  const handleSignOut = async () => {
    setAccountMenuOpen(false);
    await signOut();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Ultra-Slim Micro Utility Strip */}
      <div className="bg-[#091322] text-white/90 text-[11px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-7 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8] animate-pulse shrink-0" />
            <span className="truncate font-medium text-sky-100/90">
              {settings.announcementText}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-4 shrink-0">
            <span className="text-slate-400">{settings.supportPhone}</span>
            <span className="h-3 w-px bg-white/15" />
            <Link
              href="/seller"
              className="inline-flex items-center gap-1 text-[#38BDF8] hover:text-white font-bold transition-colors"
            >
              <Store className="w-3 h-3" /> Seller Center
            </Link>
            {currentUser?.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 text-sky-200 hover:text-white font-bold transition-colors"
              >
                <ShieldCheck className="w-3 h-3" /> Admin
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Single-Row Floating Spatial Glass Island Navbar */}
      <div className="px-2 sm:px-5 lg:px-8 pt-2 sm:pt-2.5 pb-1">
        <div className="max-w-7xl mx-auto shodepso-glass rounded-2xl border border-[#22A8E3]/20 shadow-lg shadow-[#091322]/[0.06] px-2.5 sm:px-5 h-13 sm:h-14 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
          {/* Left: Official Logo + Integrated Category Orb */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link href="/" className="focus:outline-none">
              <ShodepsoLogo size="sm" />
            </Link>

            <div className="hidden lg:block relative">
              <button
                type="button"
                onClick={() => setCatMenuOpen((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  catMenuOpen
                    ? "bg-[#091322] text-white"
                    : "bg-[#EFF8FD] hover:bg-[#DFF2FC] text-[#091322]"
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5 text-[#22A8E3]" />
                <span>Explore</span>
                <ChevronDown
                  className={cn(
                    "w-3 h-3 transition-transform",
                    catMenuOpen && "rotate-180"
                  )}
                />
              </button>

              {catMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setCatMenuOpen(false)}
                  />
                  <div className="absolute left-0 mt-3 w-[min(560px,calc(100vw-2rem))] bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/25 p-4 z-50">
                    <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-slate-100">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <Compass className="w-3.5 h-3.5 text-[#22A8E3]" />
                        Marketplace Departments
                      </span>
                      <Link
                        href="/shop"
                        onClick={() => setCatMenuOpen(false)}
                        className="text-[11px] font-bold text-[#0E89C2] hover:underline"
                      >
                        Browse All →
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {categories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/shop?category=${cat.slug}`}
                          onClick={() => setCatMenuOpen(false)}
                          className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-[#EFF8FD] transition-colors group"
                        >
                          <div className="w-8 h-8 rounded-xl bg-[#091322] group-hover:bg-[#22A8E3] text-[#38BDF8] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                            <LayoutGrid className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#091322] truncate">
                              {cat.name}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {cat.description}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Center: Sleek Navigation Pills */}
          <Suspense
            fallback={
              <div className="hidden xl:flex items-center gap-1 bg-[#F2F9FD] p-1 rounded-xl border border-[#22A8E3]/10 h-9 w-80" />
            }
          >
            <DesktopNavPills />
          </Suspense>

          {/* Right Cluster */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Clean Search Pill */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 bg-[#F2F9FD] hover:bg-[#E6F5FC] border border-[#22A8E3]/25 hover:border-[#22A8E3] rounded-xl px-3.5 py-1.5 text-xs text-slate-500 transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-[#22A8E3]" />
              <span className="hidden md:inline max-w-[150px] lg:max-w-[180px] truncate">
                Search products &amp; stores...
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="sm:hidden p-1.5 rounded-xl bg-[#EFF8FD] text-[#091322] shrink-0"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Messages & Complaints Icon (sm+ in bar; also in Mobile Drawer & Account Menu) */}
            <Link
              href={currentUser ? "/messages" : "/auth"}
              className="hidden sm:inline-flex relative p-2 rounded-xl hover:bg-[#EFF8FD] text-[#091322] transition-colors shrink-0"
              aria-label="Messages & Complaints"
              title="Messages & Admin Support"
            >
              <MessageSquare className="w-4 h-4" />
              {customerUnreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-emerald-500 text-white text-[9px] font-extrabold flex items-center justify-center animate-pulse">
                  {customerUnreadCount}
                </span>
              )}
            </Link>

            {/* Wishlist Icon (sm+ in bar; also in Mobile Drawer & Account Menu) */}
            <Link
              href={currentUser ? "/account?tab=wishlist" : "/auth"}
              className="hidden sm:inline-flex relative p-2 rounded-xl hover:bg-[#EFF8FD] text-[#091322] transition-colors shrink-0"
              aria-label="Wishlist"
            >
              <Heart className="w-4 h-4" />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#22A8E3] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {/* Real Auth Account Button / Dropdown */}
            {!currentUser ? (
              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF8FD] hover:bg-[#DFF2FC] text-[#091322] text-xs font-extrabold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#22A8E3]" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="relative flex items-center gap-1 p-0.5 sm:p-1 sm:pr-2 rounded-xl hover:bg-[#EFF8FD] transition-colors cursor-pointer shrink-0"
                >
                  <div className="w-7 h-7 rounded-lg bg-[#091322] text-[#38BDF8] flex items-center justify-center text-[11px] font-extrabold">
                    {currentUser.name.slice(0, 2).toUpperCase()}
                  </div>
                  {customerUnreadCount > 0 && (
                    <span className="sm:hidden absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                  <ChevronDown className="w-3 h-3 text-slate-500 hidden sm:block" />
                </button>

                {accountMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAccountMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2.5 w-[min(16.5rem,calc(100vw-1.5rem))] max-h-[75vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200/80 p-2 z-[60]">
                      <div className="px-3 py-2 border-b border-slate-100">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-extrabold text-[#091322] truncate">
                            {currentUser.name}
                          </p>
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] shrink-0">
                            {currentUser.role}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {currentUser.email}
                        </p>
                      </div>

                      <div className="pt-1.5 space-y-0.5">
                        <Link
                          href="/account"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <Smile className="w-4 h-4 text-[#22A8E3]" />
                          Manage My Account
                        </Link>
                        <Link
                          href="/orders"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <Package className="w-4 h-4 text-[#22A8E3]" />
                          My Orders
                        </Link>
                        <Link
                          href="/messages"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <span className="flex items-center gap-2.5">
                            <MessageSquare className="w-4 h-4 text-[#22A8E3]" />
                            Messages &amp; Complaints
                          </span>
                          {customerUnreadCount > 0 && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-500 text-white">
                              {customerUnreadCount}
                            </span>
                          )}
                        </Link>
                        <Link
                          href="/account?tab=wishlist"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <span className="flex items-center gap-2.5">
                            <Heart className="w-4 h-4 text-[#22A8E3]" />
                            My Wishlist &amp; Followed Stores
                          </span>
                          {wishlist.length > 0 && (
                            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2]">
                              {wishlist.length}
                            </span>
                          )}
                        </Link>
                        <Link
                          href="/account?tab=reviews"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <Star className="w-4 h-4 text-[#22A8E3]" />
                          My Reviews
                        </Link>
                        <Link
                          href="/account?tab=returns"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-[#EFF8FD] hover:text-[#091322] rounded-xl"
                        >
                          <XCircle className="w-4 h-4 text-[#22A8E3]" />
                          My Returns &amp; Cancellations
                        </Link>

                        <div className="my-1.5 border-t border-slate-100" />

                        <Link
                          href="/seller"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
                        >
                          <Store className="w-4 h-4 text-[#22A8E3]" />
                          Vendor Seller Center
                        </Link>
                        {currentUser.role === "admin" && (
                          <Link
                            href="/admin"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
                          >
                            <ShieldCheck className="w-4 h-4 text-[#22A8E3]" />
                            Super Admin Console
                          </Link>
                        )}

                        <div className="my-1.5 border-t border-slate-100" />

                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          Logout
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Sleek Cart Pill (Requires Sign-In) */}
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  router.push("/auth");
                } else {
                  setCartOpen(true);
                }
              }}
              className="flex items-center gap-1.5 sm:gap-2 bg-[#091322] hover:bg-[#22A8E3] text-white rounded-xl px-2.5 sm:px-3 py-1.5 transition-all shadow-sm cursor-pointer shrink-0"
              aria-label="Shopping Cart"
            >
              <div className="relative">
                <ShoppingCart className="w-4 h-4 text-[#38BDF8]" />
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#22A8E3] text-white text-[9px] font-extrabold flex items-center justify-center ring-2 ring-[#091322]">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="hidden md:inline text-xs font-extrabold tabular-nums">
                {formatLKR(cartSubtotal)}
              </span>
            </button>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden relative p-1.5 sm:p-2 rounded-xl bg-[#EFF8FD] text-[#091322] shrink-0"
              aria-label="Menu"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden mx-2.5 sm:mx-5 mt-1.5 bg-white rounded-2xl border border-[#22A8E3]/25 p-3.5 shadow-2xl space-y-3 relative z-50">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-xl bg-[#F3F9FD] text-xs font-bold text-[#091322] hover:bg-[#DFF2FC] text-center"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={currentUser ? "/messages" : "/auth"}
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#EFF8FD] text-xs font-bold text-[#0E89C2] hover:bg-[#DFF2FC] text-center flex items-center justify-center gap-1.5"
            >
              <span>Messages</span>
              {customerUnreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold">
                  {customerUnreadCount}
                </span>
              )}
            </Link>
            <Link
              href={currentUser ? "/account?tab=wishlist" : "/auth"}
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 rounded-xl bg-[#F3F9FD] text-xs font-bold text-[#091322] hover:bg-[#DFF2FC] text-center flex items-center justify-center gap-1.5"
            >
              <span>Wishlist</span>
              {wishlist.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#22A8E3] text-white text-[10px] font-extrabold">
                  {wishlist.length}
                </span>
              )}
            </Link>
          </div>
          <div className={cn("grid gap-2 pt-2 border-t border-slate-100", currentUser?.role === "admin" ? "grid-cols-2" : "grid-cols-1")}>
            <Link
              href="/seller"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#091322] text-white text-xs font-bold"
            >
              <Store className="w-3.5 h-3.5 text-[#38BDF8]" /> Seller Center
            </Link>
            {currentUser?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-bold"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Panel
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
