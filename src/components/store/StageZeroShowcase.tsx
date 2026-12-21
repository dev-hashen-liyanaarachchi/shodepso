"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
} from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

/**
 * Unique "Stage-Zero" Interactive Product Showcase:
 * Shoppers can switch flagship items, pick variants, inspect specs,
 * and add directly to cart on an animated Midnight Navy + Cyan editorial stage.
 */
export function StageZeroShowcase() {
  const { products, getVendorById, addToCart, setCartOpen } = useMarketplace();
  const featured = products.filter((p) => p.status === "active").slice(0, 4);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [chosenVariants, setChosenVariants] = useState<Record<string, string>>(
    {}
  );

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

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="relative overflow-hidden rounded-[32px] shodepso-hero-bg text-white border border-[#22A8E3]/30 shadow-2xl shadow-[#091322]/15 p-5 sm:p-7">
        {/* Decorative Ambient Cyan Light */}
        <div className="pointer-events-none absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-[#22A8E3]/20 blur-3xl" />

        {/* Header Row */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl shodepso-cyan-gradient flex items-center justify-center shadow-md shadow-[#22A8E3]/30">
              <Sparkles className="w-4 h-4 text-white" />
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight leading-tight">
                Interactive Live Stage
              </h2>
              <p className="text-[11px] text-sky-200/75">
                Pick a flagship drop, customize variants, and grab in 1 click
              </p>
            </div>
          </div>

          {/* Horizontal Thumbnail Switcher Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {featured.map((item, idx) => {
              const isCurrent = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedIndex(idx);
                    setChosenVariants({});
                  }}
                  className={cn(
                    "flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border text-xs font-bold transition-all shrink-0 cursor-pointer",
                    isCurrent
                      ? "bg-white text-[#091322] border-white shadow-md"
                      : "bg-white/10 text-sky-100 border-white/15 hover:bg-white/20"
                  )}
                >
                  <img
                    src={item.images[0]}
                    alt=""
                    className="w-6 h-6 rounded-full object-cover"
                  />
                  <span className="max-w-[95px] truncate">{item.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Animated Stage Body */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-6"
          >
            {/* Visual Showcase (5 cols) */}
            <div className="lg:col-span-5">
              <div className="relative aspect-[16/11] rounded-2xl overflow-hidden bg-white border border-white/20 shadow-xl group">
                <img
                  src={active.images[0]}
                  alt={active.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {discount > 0 && (
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full shodepso-cyan-gradient text-white text-xs font-extrabold shadow-md">
                    SAVE {discount}%
                  </span>
                )}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between bg-[#091322]/85 backdrop-blur-md rounded-xl px-3 py-2 text-[11px]">
                  <span className="flex items-center gap-1 font-bold text-white">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {active.rating.toFixed(1)} ({active.reviewCount.toLocaleString()})
                  </span>
                  <span className="text-[#38BDF8] font-bold">
                    {active.stock} ready to ship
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

              {/* Interactive Variant Selector + CTA */}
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
                    onClick={async () => {
                      const ok = await addToCart(active.id, effectiveVariant, 1);
                      if (ok) setCartOpen(true);
                    }}
                    className="px-5 py-3 rounded-2xl bg-white hover:bg-[#38BDF8] text-[#091322] text-xs font-extrabold inline-flex items-center gap-2 shadow-lg transition-colors cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Grab Now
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
                <span>{active.warranty || "1 Year Official Warranty"} • 7-Day Easy Return</span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
