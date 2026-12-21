"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Flame,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  Trophy,
  Zap,
} from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { LiveStageMode } from "@/types/marketplace";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

/**
 * Interactive Live Stage (100% Live Supabase DB):
 * Supports all 4 live discovery modes:
 * 1) Admin Curated / Sponsored Spotlight (products.is_stage_spotlight)
 * 2) Top Discounts & Flash Deals (highest % OFF & isFlashDeal)
 * 3) Best Sellers & Top Rated (highest soldCount & rating)
 * 4) New Arrivals (latest active listings)
 */
export function StageZeroShowcase() {
  const { settings, products, getVendorById, addToCart, setCartOpen } =
    useMarketplace();

  const [mode, setMode] = useState<LiveStageMode>(
    settings.stageDefaultMode || "spotlight"
  );
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [chosenVariants, setChosenVariants] = useState<Record<string, string>>(
    {}
  );

  // Sync default mode when Supabase platform_settings loads
  useEffect(() => {
    if (settings.stageDefaultMode) {
      setMode(settings.stageDefaultMode);
    }
  }, [settings.stageDefaultMode]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products]
  );

  const spotlightCount = useMemo(
    () => activeProducts.filter((p) => p.isStageSpotlight).length,
    [activeProducts]
  );

  const featured = useMemo(() => {
    if (activeProducts.length === 0) return [];

    if (mode === "spotlight") {
      const pinned = activeProducts.filter((p) => p.isStageSpotlight);
      if (pinned.length > 0) return pinned.slice(0, 4);
      // Graceful fallback to highest-discount / newest if Admin hasn't pinned any yet
      return [...activeProducts]
        .sort(
          (a, b) =>
            calcDiscountPercent(b.price, b.compareAtPrice) -
            calcDiscountPercent(a.price, a.compareAtPrice)
        )
        .slice(0, 4);
    }

    if (mode === "flash") {
      return [...activeProducts]
        .sort((a, b) => {
          const discDiff =
            calcDiscountPercent(b.price, b.compareAtPrice) -
            calcDiscountPercent(a.price, a.compareAtPrice);
          if (discDiff !== 0) return discDiff;
          return Number(Boolean(b.isFlashDeal)) - Number(Boolean(a.isFlashDeal));
        })
        .slice(0, 4);
    }

    if (mode === "bestsellers") {
      return [...activeProducts]
        .sort((a, b) => {
          if (b.soldCount !== a.soldCount) return b.soldCount - a.soldCount;
          if (b.rating !== a.rating) return b.rating - a.rating;
          return b.reviewCount - a.reviewCount;
        })
        .slice(0, 4);
    }

    // "newest"
    return activeProducts.slice(0, 4);
  }, [activeProducts, mode]);

  const active = featured[selectedIndex] || featured[0];
  if (!active) return null;

  const vendor = getVendorById(active.vendorId);
  const discount = calcDiscountPercent(active.price, active.compareAtPrice);
  const effectiveVariant =
    active.variants
      .map((v) => {
        const chosen = chosenVariants[v.name];
        return chosen && v.options.includes(chosen) ? chosen : v.options[0];
      })
      .filter(Boolean)
      .join(" / ") || "Standard";

  const modeTabs: {
    id: LiveStageMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "spotlight",
      label: spotlightCount > 0 ? "Admin Spotlight" : "Spotlight",
      icon: Sparkles,
    },
    { id: "flash", label: "Top Discounts", icon: Flame },
    { id: "bestsellers", label: "Best Sellers", icon: Trophy },
    { id: "newest", label: "New Arrivals", icon: Zap },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="relative overflow-hidden rounded-[28px] sm:rounded-[32px] shodepso-hero-bg text-white border border-[#22A8E3]/30 shadow-2xl shadow-[#091322]/15 p-5 sm:p-7">
        {/* Decorative Ambient Cyan Light */}
        <div className="pointer-events-none absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-[#22A8E3]/20 blur-3xl" />

        {/* Header Row: Title + Live Mode Switcher */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl shodepso-cyan-gradient flex items-center justify-center shadow-md shadow-[#22A8E3]/30 shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
                Interactive Live Stage
              </h2>
              <p className="text-[11px] text-sky-200/75">
                {mode === "spotlight"
                  ? "Admin-curated flagship & sponsored spotlight picks"
                  : mode === "flash"
                  ? "Biggest live percentage discounts & flash drops"
                  : mode === "bestsellers"
                  ? "Most purchased & highest-rated verified items"
                  : "Freshly published listings across verified stores"}
              </p>
            </div>
          </div>

          {/* 4 Live Mode Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {modeTabs.map((t) => {
              const Icon = t.icon;
              const isCurrentMode = mode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setMode(t.id);
                    setSelectedIndex(0);
                    setChosenVariants({});
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all shrink-0 cursor-pointer border",
                    isCurrentMode
                      ? "shodepso-cyan-gradient text-white border-[#38BDF8] shadow-md shadow-[#22A8E3]/25"
                      : "bg-white/8 text-sky-100 border-white/15 hover:bg-white/15"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Horizontal Product Thumbnail Switcher Pills */}
        <div className="relative z-10 flex items-center gap-2 overflow-x-auto no-scrollbar pt-4 pb-1">
          {featured.map((item, idx) => {
            const isCurrent = idx === selectedIndex;
            const itemDisc = calcDiscountPercent(
              item.price,
              item.compareAtPrice
            );
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedIndex(idx);
                  setChosenVariants({});
                }}
                className={cn(
                  "flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-xs font-bold transition-all shrink-0 cursor-pointer",
                  isCurrent
                    ? "bg-white text-[#091322] border-white shadow-md"
                    : "bg-white/10 text-sky-100 border-white/15 hover:bg-white/20"
                )}
              >
                <img
                  src={item.images[0]}
                  alt=""
                  className="w-6 h-6 rounded-full object-cover bg-white"
                />
                <span className="max-w-[110px] truncate">{item.title}</span>
                {itemDisc > 0 && (
                  <span
                    className={cn(
                      "text-[9px] font-extrabold px-1.5 py-0.5 rounded-full",
                      isCurrent
                        ? "bg-[#EFF8FD] text-[#0E89C2]"
                        : "bg-[#22A8E3]/30 text-[#38BDF8]"
                    )}
                  >
                    -{itemDisc}%
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Animated Stage Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${mode}-${active.id}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-5"
          >
            {/* Visual Showcase (5 cols) */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[16/11] rounded-2xl overflow-hidden bg-white border border-white/20 shadow-xl group">
                <img
                  src={active.images[0]}
                  alt={active.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                  {active.isStageSpotlight && (
                    <span className="px-2.5 py-1 rounded-full bg-[#091322]/90 border border-[#38BDF8]/50 text-[#38BDF8] text-[10px] font-extrabold inline-flex items-center gap-1 shadow-md">
                      <Sparkles className="w-3 h-3" /> SPOTLIGHT
                    </span>
                  )}
                  {discount > 0 && (
                    <span className="px-2.5 py-1 rounded-full shodepso-cyan-gradient text-white text-[10px] font-extrabold shadow-md">
                      SAVE {discount}%
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-[#091322]/85 backdrop-blur-md rounded-xl px-3 py-2 text-[11px]">
                  <span className="flex items-center gap-1 font-bold text-white">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {active.rating.toFixed(1)} ({active.reviewCount.toLocaleString()}) •{" "}
                    {active.soldCount} sold
                  </span>
                  <span
                    className={cn(
                      "font-bold",
                      active.stock === 0 ? "text-rose-400" : "text-[#38BDF8]"
                    )}
                  >
                    {active.stock > 0
                      ? `${active.stock} ready to ship`
                      : "Out of Stock"}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Controls & Live Specs (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              {vendor && (
                <Link
                  href={`/store/${vendor.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] hover:underline"
                >
                  <span>Fulfilled by {vendor.storeName}</span>
                  {vendor.verified && <BadgeCheck className="w-4 h-4" />}
                </Link>
              )}

              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-tight">
                  {active.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                  {active.shortDescription}
                </p>
              </div>

              {/* Spec Bento Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Object.entries(active.specs)
                  .slice(0, 4)
                  .map(([k, v]) => (
                    <div
                      key={k}
                      className="rounded-xl bg-white/8 border border-white/10 p-2.5"
                    >
                      <p className="text-[10px] uppercase tracking-wider text-sky-200/70 font-bold">
                        {k}
                      </p>
                      <p className="text-xs font-bold text-white truncate mt-0.5">
                        {v}
                      </p>
                    </div>
                  ))}
              </div>

              {/* Interactive Multi-Variant Selector + CTA */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
                <div className="space-y-3">
                  {active.variants.map((variant) => {
                    const currentVal =
                      chosenVariants[variant.name] &&
                      variant.options.includes(chosenVariants[variant.name])
                        ? chosenVariants[variant.name]
                        : variant.options[0];
                    return (
                      <div key={variant.name}>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Select {variant.name}:{" "}
                          <span className="text-white">{currentVal}</span>
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {variant.options.map((opt) => {
                            const selected = currentVal === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setChosenVariants((prev) => ({
                                    ...prev,
                                    [variant.name]: opt,
                                  }))
                                }
                                className={cn(
                                  "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                                  selected
                                    ? "bg-[#22A8E3] text-white border-[#38BDF8]"
                                    : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/20"
                                )}
                              >
                                {selected && (
                                  <Check className="w-3 h-3 inline mr-1" />
                                )}
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xl sm:text-2xl font-extrabold text-[#38BDF8] tabular-nums leading-none">
                      {formatLKR(active.price)}
                    </p>
                    {active.compareAtPrice && (
                      <p className="text-xs text-slate-400 line-through tabular-nums mt-0.5">
                        {formatLKR(active.compareAtPrice)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={active.stock === 0}
                    onClick={async () => {
                      const ok = await addToCart(active.id, effectiveVariant, 1);
                      if (ok) setCartOpen(true);
                    }}
                    className="px-5 py-3 rounded-2xl bg-white hover:bg-[#38BDF8] disabled:bg-slate-400 text-[#091322] text-xs font-extrabold inline-flex items-center gap-2 shadow-lg transition-colors cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    {active.stock > 0 ? "Grab Now" : "Sold Out"}
                  </button>

                  <Link
                    href={`/product/${active.slug}`}
                    className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                    aria-label="Open full product page"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-sky-200/80 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>
                  {active.warranty || "1 Year Official Warranty"} • 7-Day Easy
                  Return
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
