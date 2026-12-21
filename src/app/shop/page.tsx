"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Filter, RotateCcw, Search, SlidersHorizontal, Zap } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/store/ProductCard";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatLKR } from "@/lib/utils";

const SHOP_PAGE_SIZE = 9;

function ShopContent() {
  const searchParams = useSearchParams();
  const paramCategory = searchParams.get("category") || "all";
  const paramFlash = searchParams.get("flash") === "true";
  const paramWishlist = searchParams.get("wishlist") === "true";
  const paramQuery = searchParams.get("q") || "";

  const { products, categories, vendors, wishlist } = useMarketplace();

  const catalogMaxPrice = useMemo(() => {
    const highest = products.reduce(
      (max, p) => (p.price > max ? p.price : max),
      0
    );
    return Math.max(500000, Math.ceil(highest / 50000) * 50000);
  }, [products]);

  const [query, setQuery] = useState(paramQuery);
  const [category, setCategory] = useState(paramCategory);
  const [vendorId, setVendorId] = useState("all");
  // null = Any Price (never hides expensive products like Rs. 500,000+ phones!)
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [flashOnly, setFlashOnly] = useState(paramFlash);
  const [wishlistOnly, setWishlistOnly] = useState(paramWishlist);
  const [freeShippingOnly, setFreeShippingOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"featured" | "price_asc" | "price_desc" | "rating">(
    "featured"
  );
  const [page, setPage] = useState(1);

  // Sync filters whenever URL query params change (e.g., Marketplace <-> Drops <-> Explore Categories)
  useEffect(() => {
    setCategory(paramCategory);
    setFlashOnly(paramFlash);
    setWishlistOnly(paramWishlist);
    if (paramQuery) setQuery(paramQuery);
    setPage(1);
  }, [paramCategory, paramFlash, paramWishlist, paramQuery]);

  useEffect(() => {
    setPage(1);
  }, [query, category, vendorId, maxPrice, flashOnly, wishlistOnly, freeShippingOnly, sortBy]);

  const approvedVendors = vendors.filter((v) => v.status === "approved");

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.status !== "active") return false;
      if (category !== "all" && p.categorySlug !== category) return false;
      if (vendorId !== "all" && p.vendorId !== vendorId) return false;
      if (maxPrice !== null && p.price > maxPrice) return false;
      if (flashOnly && !p.isFlashDeal) return false;
      if (wishlistOnly && !wishlist.includes(p.id)) return false;
      if (freeShippingOnly && !p.freeShipping) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.shortDescription.toLowerCase().includes(q) &&
        !p.categorySlug.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "rating") return [...list].sort((a, b) => b.rating - a.rating);
    return [...list].sort((a, b) => b.soldCount - a.soldCount);
  }, [
    products,
    query,
    category,
    vendorId,
    maxPrice,
    flashOnly,
    wishlistOnly,
    freeShippingOnly,
    wishlist,
    sortBy,
  ]);

  const resetFilters = () => {
    setQuery("");
    setCategory("all");
    setVendorId("all");
    setMaxPrice(null);
    setFlashOnly(false);
    setWishlistOnly(false);
    setFreeShippingOnly(false);
    setSortBy("featured");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="rounded-3xl shodepso-hero-bg text-white p-6 sm:p-8 mb-8 border border-[#22A8E3]/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {wishlistOnly
              ? "My Saved Wishlist"
              : flashOnly
              ? "Live Flash Drops"
              : "SHODEPSO Marketplace"}
          </h1>
          <p className="text-xs sm:text-sm text-sky-200/80 mt-1">
            Showing {filteredProducts.length} verified products across {approvedVendors.length} trusted sellers
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#38BDF8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter products by keyword..."
            className="w-full bg-white/10 border border-white/20 rounded-2xl pl-10 pr-4 py-2.5 text-xs font-medium text-white placeholder:text-slate-300 focus:outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-5">
          <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#22A8E3]" />
                Smart Filters
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-[11px] font-bold text-[#0E89C2] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            {/* Category */}
            <div>
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Vendor */}
            <div>
              <label className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-2">
                Verified Seller
              </label>
              <select
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
              >
                <option value="all">All Approved Vendors</option>
                {approvedVendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.storeName} ({v.city})
                  </option>
                ))}
              </select>
            </div>

            {/* Max Price Slider (Dynamic Ceiling — Defaults to Any Price) */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Max Price
                </span>
                <span className="font-extrabold text-[#0E89C2] tabular-nums">
                  {maxPrice === null ? "Any Price" : formatLKR(maxPrice)}
                </span>
              </div>
              <input
                type="range"
                min={5000}
                max={catalogMaxPrice}
                step={5000}
                value={maxPrice ?? catalogMaxPrice}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMaxPrice(val >= catalogMaxPrice ? null : val);
                }}
                className="w-full accent-[#22A8E3]"
              />
            </div>

            {/* Toggle Checkboxes */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={flashOnly}
                  onChange={(e) => setFlashOnly(e.target.checked)}
                  className="rounded accent-[#22A8E3] w-4 h-4"
                />
                <Zap className="w-3.5 h-3.5 text-[#22A8E3]" />
                Flash Deals Only
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={freeShippingOnly}
                  onChange={(e) => setFreeShippingOnly(e.target.checked)}
                  className="rounded accent-[#22A8E3] w-4 h-4"
                />
                Free Islandwide Shipping
              </label>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={wishlistOnly}
                  onChange={(e) => setWishlistOnly(e.target.checked)}
                  className="rounded accent-[#22A8E3] w-4 h-4"
                />
                Saved Wishlist Only ({wishlist.length})
              </label>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-white rounded-2xl border border-slate-200/80 px-4 py-3">
            <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[#22A8E3]" />
              {filteredProducts.length} result{filteredProducts.length === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as typeof sortBy)
                }
                className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-1.5 text-xs font-bold text-[#091322] focus:outline-none"
              >
                <option value="featured">Best Selling</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200 p-14 text-center">
              <p className="text-base font-extrabold text-[#091322]">
                No matching products found
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try broadening your price ceiling or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-5 py-2.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-bold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredProducts
                  .slice((page - 1) * SHOP_PAGE_SIZE, page * SHOP_PAGE_SIZE)
                  .map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      showFlashProgress={flashOnly}
                    />
                  ))}
              </div>
              <Pagination
                currentPage={page}
                totalItems={filteredProducts.length}
                pageSize={SHOP_PAGE_SIZE}
                onPageChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                itemLabel="products"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <StoreShell>
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-slate-500">
            Loading marketplace...
          </div>
        }
      >
        <ShopContent />
      </Suspense>
    </StoreShell>
  );
}
