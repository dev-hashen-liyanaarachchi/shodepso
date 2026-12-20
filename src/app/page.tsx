"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cable,
  Gamepad2,
  Headphones,
  Home,
  Laptop,
  Loader2,
  Package,
  Plus,
  Shirt,
  Smartphone,
  Sparkles,
  Store,
  Watch,
  Zap,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { BentoHero, type HeroMoodFilter } from "@/components/store/BentoHero";
import { ProductCard } from "@/components/store/ProductCard";
import { StageZeroShowcase } from "@/components/store/StageZeroShowcase";
import { VendorTrustPods } from "@/components/store/VendorTrustPods";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn } from "@/lib/utils";

const HOME_PAGE_SIZE = 8;

const CATEGORY_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Smartphone,
  Laptop,
  Headphones,
  Watch,
  Home,
  Shirt,
  Sparkles,
  Gamepad2,
  Cable,
};

export default function HomePage() {
  const { categories, products, loading } = useMarketplace();
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [mood, setMood] = useState<HeroMoodFilter>("all");
  const [gridPage, setGridPage] = useState(1);

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "active"),
    [products]
  );

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      if (selectedCategory !== "all" && p.categorySlug !== selectedCategory) {
        return false;
      }
      if (mood === "flash" && !p.isFlashDeal) return false;
      if (mood === "under15k" && p.price > 15000) return false;
      if (mood === "toprated" && p.rating < 4.8) return false;
      return true;
    });
  }, [activeProducts, selectedCategory, mood]);

  const handleMoodChange = (nextMood: HeroMoodFilter) => {
    setMood(nextMood);
    setSelectedCategory("all");
    setGridPage(1);
  };

  return (
    <StoreShell>
      {/* 1. Compact Spatial Hero */}
      <BentoHero activeMood={mood} onMoodSelect={handleMoodChange} />

      {/* 2. Floating Category Capsule Rail */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("all");
              setMood("all");
            }}
            className={cn(
              "inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer border shrink-0",
              selectedCategory === "all" && mood === "all"
                ? "bg-[#091322] text-white border-[#091322] shadow-md"
                : "bg-white text-[#091322] border-slate-200 hover:border-[#22A8E3]"
            )}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
            All Collections
          </button>

          {categories.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.icon] || Package;
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  setMood("all");
                }}
                className={cn(
                  "inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border shrink-0",
                  active
                    ? "shodepso-cyan-gradient text-white border-transparent shadow-md shadow-[#22A8E3]/25"
                    : "bg-white text-slate-700 border-slate-200/90 hover:border-[#22A8E3] hover:text-[#091322]"
                )}
              >
                <Icon
                  className={cn(
                    "w-3.5 h-3.5",
                    active ? "text-white" : "text-[#22A8E3]"
                  )}
                />
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Live Supabase Marketplace Grid */}
      <section
        id="marketplace-grid"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 scroll-mt-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#22A8E3]">
              {mood === "flash" && <Zap className="w-3.5 h-3.5 fill-current" />}
              <span>
                {mood === "flash"
                  ? "Limited Stock Drops"
                  : mood === "under15k"
                  ? "Smart Value Picks"
                  : mood === "toprated"
                  ? "Highest Rated 4.8+"
                  : "Live Multi-Vendor Catalog"}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#091322] tracking-tight mt-0.5">
              {selectedCategory === "all"
                ? mood === "flash"
                  ? "Live Flash Drops"
                  : mood === "under15k"
                  ? "Best Picks Under Rs. 15,000"
                  : mood === "toprated"
                  ? "Top-Rated Flagship Gear"
                  : "Trending Across SHODEPSO"
                : categories.find((c) => c.slug === selectedCategory)?.name}
            </h2>
          </div>

          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#22A8E3] text-xs font-extrabold text-[#091322] hover:text-[#0E89C2] transition-colors"
          >
            Full Catalog ({activeProducts.length})
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-14 text-center flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 text-[#22A8E3] animate-spin" />
            <p className="text-xs font-bold text-slate-500">
              Loading live products from Supabase...
            </p>
          </div>
        ) : activeProducts.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#22A8E3]/25 p-10 text-center space-y-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center mx-auto">
              <Package className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#091322]">
              Your Live Database is Ready!
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No products have been published yet. Sign in, open a Seller Store,
              and add your first product with Cloudflare R2 image uploads!
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <Link
                href="/auth?tab=seller"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
              >
                <Plus className="w-3.5 h-3.5" /> Open Store &amp; Add Products
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#091322] text-white text-xs font-bold"
              >
                Super Admin Console
              </Link>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center">
            <p className="text-sm font-extrabold text-[#091322]">
              No items in this filter right now
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setMood("all");
              }}
              className="mt-3 px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-bold cursor-pointer"
            >
              Show All Products
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {filteredProducts
                .slice((gridPage - 1) * HOME_PAGE_SIZE, gridPage * HOME_PAGE_SIZE)
                .map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    showFlashProgress={mood === "flash" || Boolean(product.isFlashDeal)}
                  />
                ))}
            </div>
            <Pagination
              currentPage={gridPage}
              totalItems={filteredProducts.length}
              pageSize={HOME_PAGE_SIZE}
              onPageChange={(next) => {
                setGridPage(next);
                document
                  .getElementById("marketplace-grid")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              itemLabel="products"
            />
          </div>
        )}
      </section>

      {/* 4. Interactive Live Stage (renders automatically once products exist) */}
      <StageZeroShowcase />

      {/* 5. Radial Trust-Ring Vendor Pods */}
      <VendorTrustPods />

      {/* 6. Seller Network Launch Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-2">
        <div className="relative overflow-hidden rounded-[28px] bg-white border border-[#22A8E3]/30 p-6 sm:p-8 shadow-lg shadow-[#22A8E3]/5 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-xl">
            <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center shrink-0 shadow-md">
              <Store className="w-6 h-6" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#22A8E3]">
                SHODEPSO Seller OS
              </span>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#091322] leading-tight mt-0.5">
                Launch Your Verified Store in Minutes
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Zero setup fees, real-time analytics, split-cart fulfillment, and
                fast Sri Lankan bank payouts.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/auth?tab=seller"
              className="px-5 py-3 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-md shadow-[#22A8E3]/25 hover:brightness-105 transition-all"
            >
              Apply as Seller
            </Link>
            <Link
              href="/seller"
              className="px-5 py-3 rounded-xl bg-[#091322] hover:bg-[#13243F] text-white text-xs font-bold transition-colors"
            >
              Seller Center →
            </Link>
          </div>
        </div>
      </section>
    </StoreShell>
  );
}
