"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  calcDiscountPercent,
  cn,
  formatLKR,
  SRI_LANKA_DISTRICTS,
} from "@/lib/utils";

export type HeroMoodFilter = "all" | "flash" | "under15k" | "toprated";

interface BentoHeroProps {
  activeMood?: HeroMoodFilter;
  onMoodSelect?: (mood: HeroMoodFilter) => void;
}

export function BentoHero({
  activeMood = "all",
  onMoodSelect,
}: BentoHeroProps) {
  const { settings, products, vendors, addToCart, getVendorById } =
    useMarketplace();

  const deckProducts = products
    .filter((p) => p.status === "active")
    .slice(0, 5);

  const [activeIdx, setActiveIdx] = useState(0);
  const [deckPaused, setDeckPaused] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [district, setDistrict] = useState<string>("Colombo");

  useEffect(() => {
    const check = () => setIsMobileView(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const [secondsLeft, setSecondsLeft] = useState(5 * 3600 + 41 * 60 + 28);
  useEffect(() => {
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 5 * 3600 + 41 * 60 + 28));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Auto-cycle 3D Spring Card Deck every 3.8s (pauses smoothly on hover)
  useEffect(() => {
    if (deckProducts.length <= 1 || deckPaused) return;
    const t = setInterval(() => {
      setActiveIdx((i) => (i + 1) % deckProducts.length);
    }, 3800);
    return () => clearInterval(t);
  }, [deckProducts.length, deckPaused]);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const districtInfo =
    SRI_LANKA_DISTRICTS.find((d) => d.name === district) ||
    SRI_LANKA_DISTRICTS[0];

  const approvedVendorCount = vendors.filter(
    (v) => v.status === "approved"
  ).length;

  const total = deckProducts.length;
  const safeIdx = total > 0 ? activeIdx % total : 0;
  const prevIdx = total > 1 ? (safeIdx - 1 + total) % total : -1;
  const nextIdx = total > 2 ? (safeIdx + 1) % total : -1;

  const moods: {
    id: HeroMoodFilter;
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "all", label: "All Trending" },
    { id: "flash", label: "Flash Drops", icon: Zap },
    { id: "under15k", label: "Under Rs. 15K", icon: Flame },
    { id: "toprated", label: "Top Rated 4.8+", icon: Sparkles },
  ];

  const handleMoodClick = (id: HeroMoodFilter) => {
    if (onMoodSelect) {
      onMoodSelect(id);
      const el = document.getElementById("marketplace-grid");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <section className="relative z-0 overflow-hidden shodepso-dot-canvas border-b border-[#22A8E3]/15">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 lg:pt-5 lg:pb-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* LEFT: Compact Spatial Editorial Stage */}
          <div className="lg:col-span-6 space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#091322] text-white text-[11px] font-bold shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#38BDF8] animate-pulse" />
                {approvedVendorCount > 0
                  ? `${approvedVendorCount} Verified Seller${approvedVendorCount === 1 ? "" : "s"} Live`
                  : "Live Multi-Vendor Marketplace"}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#22A8E3]/25 text-[11px] font-semibold text-slate-600 shadow-xs">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                100% Escrow Protected • Islandwide Delivery
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-[1.06] text-[#091322]">
              <span>{settings.heroTitleLine1}.</span>{" "}
              <span className="text-gradient-cyan">
                {settings.heroTitleLine2}.
              </span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg">
              {settings.heroSubtitle}
            </p>

            {/* Primary Actions + District ETA */}
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs sm:text-sm font-extrabold shadow-md shadow-[#22A8E3]/25 hover:brightness-105 transition-all"
              >
                Explore Marketplace
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/seller"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#091322] hover:bg-[#13243F] text-white text-xs sm:text-sm font-bold transition-all"
              >
                <Store className="w-3.5 h-3.5 text-[#38BDF8]" />
                Open Store
              </Link>

              <div className="inline-flex items-center gap-1.5 bg-white border border-[#22A8E3]/25 rounded-xl px-2.5 py-1.5 shadow-xs">
                <MapPin className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="text-xs font-bold text-[#091322] bg-transparent focus:outline-none cursor-pointer"
                  aria-label="Select district"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <span className="px-2 py-0.5 rounded-lg bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold">
                  {districtInfo.eta}
                </span>
              </div>
            </div>

            {/* Quick Lens Mood Pills */}
            <div className="pt-2 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:overflow-visible">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                Quick Lens:
              </span>
              {moods.map((m) => {
                const Icon = m.icon;
                const active = activeMood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleMoodClick(m.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all cursor-pointer border shrink-0 whitespace-nowrap",
                      active
                        ? "bg-[#091322] text-white border-[#091322] shadow-sm"
                        : "bg-white/90 text-slate-700 border-slate-200 hover:border-[#22A8E3] hover:text-[#0E89C2]"
                    )}
                  >
                    {Icon && (
                      <Icon
                        className={cn(
                          "w-3 h-3",
                          active ? "text-[#38BDF8]" : "text-[#22A8E3]"
                        )}
                      />
                    )}
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Interactive 3D Spring Card Deck (or Live Launch Card if DB is fresh) */}
          <div
            className="lg:col-span-6 relative"
            onMouseEnter={() => setDeckPaused(true)}
            onMouseLeave={() => setDeckPaused(false)}
          >
            <div className="relative h-[255px] sm:h-[285px] flex items-center justify-center select-none overflow-hidden sm:overflow-visible">
              <div className="pointer-events-none absolute w-64 h-64 rounded-full bg-[#22A8E3]/20 blur-3xl" />

              {total === 0 ? (
                <div className="relative z-10 w-full max-w-md rounded-[28px] shodepso-dark-card text-white border border-[#38BDF8]/40 p-6 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-full shodepso-cyan-gradient text-[10px] font-extrabold uppercase">
                      Live Database Connected
                    </span>
                    <span className="text-[11px] font-bold text-[#38BDF8]">
                      Supabase + R2 Ready
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold leading-snug">
                    Ready for Your First Products!
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Sign in, register your first seller store, and upload real
                    product photos directly to Cloudflare R2 — they&apos;ll appear
                    right here in this 3D interactive deck!
                  </p>
                  <div className="flex items-center gap-2.5 pt-1">
                    <Link
                      href="/auth?tab=seller"
                      className="flex-1 py-2.5 rounded-xl bg-white hover:bg-[#38BDF8] text-[#091322] text-xs font-extrabold text-center transition-colors"
                    >
                      Register First Store
                    </Link>
                    <Link
                      href="/seller"
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                    >
                      Seller Center
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {deckProducts.map((product, idx) => {
                    const isCenter = idx === safeIdx;
                    const isLeft = idx === prevIdx;
                    const isRight = idx === nextIdx;

                    if (!isCenter && !isLeft && !isRight) return null;

                    const vendor = getVendorById(product.vendorId);
                    const discount = calcDiscountPercent(
                      product.price,
                      product.compareAtPrice
                    );

                    return (
                      <motion.div
                        key={product.id}
                        layout
                        initial={false}
                        animate={{
                          x: isCenter
                            ? 0
                            : isLeft
                            ? isMobileView
                              ? -68
                              : -135
                            : isMobileView
                            ? 68
                            : 135,
                          y: isCenter ? 0 : 14,
                          scale: isCenter ? 1 : 0.84,
                          rotate: isCenter ? 0 : isLeft ? -7 : 7,
                          zIndex: isCenter ? 10 : 5,
                          opacity: isCenter ? 1 : isMobileView ? 0.5 : 0.72,
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 290,
                          damping: 26,
                        }}
                        onClick={() => {
                          if (!isCenter) setActiveIdx(idx);
                        }}
                        className={cn(
                          "absolute w-[262px] max-w-[calc(100vw-2.5rem)] sm:w-[300px] rounded-[24px] sm:rounded-[26px] overflow-hidden border transition-shadow",
                          isCenter
                            ? "shodepso-dark-card text-white border-[#38BDF8]/45 shadow-2xl shadow-[#091322]/30"
                            : "bg-white text-[#091322] border-slate-200 shadow-lg cursor-pointer hover:opacity-95"
                        )}
                      >
                        <div className="p-3.5 pb-0 flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1",
                              isCenter
                                ? "shodepso-cyan-gradient text-white"
                                : "bg-[#EFF8FD] text-[#0E89C2]"
                            )}
                          >
                            {discount > 0 ? `-${discount}% DROP` : "SPOTLIGHT"}
                          </span>

                          {isCenter && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold tabular-nums text-[#38BDF8] bg-white/10 px-2 py-0.5 rounded-full">
                              <Clock className="w-3 h-3" />
                              {hrs}:{mins}:{secs}
                            </span>
                          )}
                        </div>

                        <div className="p-3.5 flex items-center gap-3.5">
                          <Link
                            href={`/product/${product.slug}`}
                            className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-white shrink-0 border border-white/15 block"
                          >
                            <img
                              src={product.images[0]}
                              alt={product.title}
                              className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                            />
                          </Link>

                          <div className="min-w-0 flex-1">
                            {vendor && (
                              <p
                                className={cn(
                                  "text-[10px] font-bold flex items-center gap-1 truncate",
                                  isCenter ? "text-sky-200/90" : "text-slate-500"
                                )}
                              >
                                {vendor.storeName}
                                {vendor.verified && (
                                  <BadgeCheck className="w-3 h-3 text-[#38BDF8] shrink-0" />
                                )}
                              </p>
                            )}

                            <Link
                              href={`/product/${product.slug}`}
                              className={cn(
                                "block text-xs sm:text-sm font-extrabold line-clamp-2 leading-snug mt-1",
                                isCenter
                                  ? "text-white hover:text-[#38BDF8]"
                                  : "text-[#091322]"
                              )}
                            >
                              {product.title}
                            </Link>

                            <div className="mt-2">
                              <p
                                className={cn(
                                  "text-base font-extrabold tabular-nums",
                                  isCenter ? "text-[#38BDF8]" : "text-[#091322]"
                                )}
                              >
                                {formatLKR(product.price)}
                              </p>
                              {product.compareAtPrice && (
                                <p className="text-[10px] text-slate-400 line-through tabular-nums">
                                  {formatLKR(product.compareAtPrice)}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {isCenter && (
                          <div className="px-3.5 pb-3.5 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => addToCart(product.id)}
                              className="flex-1 py-2 rounded-xl bg-white hover:bg-[#38BDF8] text-[#091322] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <ShoppingCart className="w-3.5 h-3.5" />
                              Instant Add
                            </button>
                            <Link
                              href={`/product/${product.slug}`}
                              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors"
                            >
                              Inspect
                            </Link>
                          </div>
                        )}
                      </motion.div>
                    );
                  })}

                  {total > 1 && (
                    <div className="absolute bottom-0 sm:-bottom-1 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-white/95 backdrop-blur-md border border-[#22A8E3]/25 rounded-full px-2.5 py-1 shadow-md">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveIdx((i) => (i - 1 + total) % total)
                        }
                        className="p-1 rounded-full hover:bg-[#EFF8FD] text-[#091322] cursor-pointer"
                        aria-label="Previous featured item"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-center gap-1.5 px-1">
                        {deckProducts.map((p, i) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setActiveIdx(i)}
                            className={cn(
                              "h-1.5 rounded-full transition-all cursor-pointer",
                              i === safeIdx
                                ? "w-5 bg-[#22A8E3]"
                                : "w-1.5 bg-slate-300 hover:bg-slate-400"
                            )}
                            aria-label={`Select card ${i + 1}`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveIdx((i) => (i + 1) % total)}
                        className="p-1 rounded-full hover:bg-[#EFF8FD] text-[#091322] cursor-pointer"
                        aria-label="Next featured item"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Kinetic Midnight Navy & Cyan Infinite Marquee Strip */}
      <div className="bg-[#091322] border-t border-[#22A8E3]/25 py-2 overflow-hidden">
        <div className="animate-shodepso-marquee flex items-center gap-8 text-[11px] font-bold tracking-wider uppercase text-sky-100/90">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 pr-8 shrink-0">
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                Free Shipping Over {formatLKR(settings.freeShippingThreshold)}
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                100% Escrow Buyer Protection
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                Multi-Vendor Split Cart &amp; Cross-Seller Compare
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                Cash on Delivery • Bank Transfer • Card Ready
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                Open Your SHODEPSO Store Today — 0% Setup Fee
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
