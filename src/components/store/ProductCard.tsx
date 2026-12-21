"use client";

import React from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Eye,
  Heart,
  Plus,
  Scale,
  Star,
  Truck,
} from "lucide-react";
import { Product } from "@/types/marketplace";
import { useMarketplace } from "@/context/MarketplaceContext";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

interface ProductCardProps {
  product: Product;
  showFlashProgress?: boolean;
}

export function ProductCard({
  product,
  showFlashProgress = false,
}: ProductCardProps) {
  const {
    getVendorById,
    addToCart,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setQuickViewProductId,
  } = useMarketplace();

  const vendor = getVendorById(product.vendorId);
  const discount = calcDiscountPercent(product.price, product.compareAtPrice);
  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const hasSecondaryImg = product.images.length > 1;
  const specPills = Object.values(product.specs).slice(0, 2);
  const totalUnits = product.stock + product.soldCount;
  const liveClaimedPercent =
    totalUnits > 0 ? Math.round((product.soldCount / totalUnits) * 100) : 0;

  return (
    <div className="group relative flex flex-col bg-white rounded-[26px] border border-slate-200/80 hover:border-[#22A8E3]/60 shadow-xs hover:shadow-2xl hover:shadow-[#22A8E3]/12 hover:-translate-y-1 transition-all duration-300 overflow-hidden">
      {/* Visual Media Canvas with Secondary-Angle Hover Cross-Fade */}
      <div className="relative aspect-[4/3.4] bg-gradient-to-br from-[#F2F9FD] via-white to-[#EFF8FD] overflow-hidden">
        <Link href={`/product/${product.slug}`} className="block w-full h-full">
          <img
            src={product.images[0]}
            alt={product.title}
            className={cn(
              "w-full h-full object-cover transition-all duration-500",
              hasSecondaryImg
                ? "group-hover:opacity-0 group-hover:scale-105"
                : "group-hover:scale-105"
            )}
            loading="lazy"
          />
          {hasSecondaryImg && (
            <img
              src={product.images[1]}
              alt={`${product.title} alternate view`}
              className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
              loading="lazy"
            />
          )}
        </Link>

        {/* Top Left Floating Tag Stack */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          {discount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shodepso-cyan-gradient text-white shadow-sm">
              -{discount}%
            </span>
          )}
          {product.badge && (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#091322]/85 text-white backdrop-blur-md">
              {product.badge}
            </span>
          )}
        </div>

        {/* Top Right Spatial Action Orbit */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center shadow-md backdrop-blur-md transition-all cursor-pointer",
              isWishlisted
                ? "bg-[#22A8E3] text-white"
                : "bg-white/90 text-[#091322] hover:bg-[#22A8E3] hover:text-white"
            )}
            aria-label="Toggle wishlist"
          >
            <Heart className={cn("w-3.5 h-3.5", isWishlisted && "fill-current")} />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProductId(product.id)}
            className="w-8 h-8 rounded-xl bg-white/90 text-[#091322] hover:bg-[#091322] hover:text-[#38BDF8] flex items-center justify-center shadow-md backdrop-blur-md transition-all opacity-95 sm:opacity-0 sm:translate-x-2 sm:group-hover:opacity-100 sm:group-hover:translate-x-0 cursor-pointer"
            aria-label="Quick view"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center shadow-md backdrop-blur-md transition-all cursor-pointer",
              isCompared
                ? "bg-[#091322] text-[#38BDF8] opacity-100"
                : "bg-white/90 text-[#091322] hover:bg-[#091322] hover:text-[#38BDF8] opacity-95 sm:opacity-0 sm:translate-x-2 sm:group-hover:opacity-100 sm:group-hover:translate-x-0"
            )}
            aria-label="Compare product"
            title="Compare side-by-side"
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom Floating Frosted Rating + Shipping Capsule */}
        <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-extrabold text-[#091322] shadow-xs">
            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
            {product.rating.toFixed(1)}
            <span className="text-slate-400 font-semibold">
              ({product.reviewCount})
            </span>
          </span>

          {product.freeShipping && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#091322]/85 backdrop-blur-md text-[10px] font-bold text-[#38BDF8]">
              <Truck className="w-3 h-3" /> Free
            </span>
          )}
        </div>
      </div>

      {/* Product Details */}
      <div className="flex flex-col flex-1 p-4">
        {vendor && (
          <Link
            href={`/store/${vendor.slug}`}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-[#22A8E3] transition-colors mb-1 w-fit"
          >
            <span className="truncate max-w-[165px]">{vendor.storeName}</span>
            {vendor.verified && (
              <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
            )}
          </Link>
        )}

        <Link
          href={`/product/${product.slug}`}
          className="text-sm font-extrabold text-[#091322] hover:text-[#22A8E3] transition-colors line-clamp-2 leading-snug min-h-[2.4rem]"
        >
          {product.title}
        </Link>

        {/* Micro-Spec Chips (Instant comparison at a glance) */}
        {specPills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {specPills.map((spec) => (
              <span
                key={spec}
                className="px-2 py-0.5 rounded-lg bg-[#F2F9FD] border border-[#22A8E3]/15 text-[10px] font-semibold text-slate-600 truncate max-w-[140px]"
              >
                {spec}
              </span>
            ))}
          </div>
        )}

        {/* Live Inventory & Sold Progress Bar */}
        {showFlashProgress ? (
          <div className="mt-3">
            <div className="flex items-center justify-between text-[10px] font-bold mb-1">
              <span className="text-[#0E89C2]">
                {liveClaimedPercent}% Claimed ({product.soldCount} sold)
              </span>
              <span
                className={
                  product.stock === 0
                    ? "text-rose-600 font-extrabold"
                    : product.stock <= 3
                    ? "text-amber-600 font-extrabold"
                    : "text-slate-400"
                }
              >
                {product.stock > 0 ? `${product.stock} left` : "Out of Stock"}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#EFF8FD] overflow-hidden">
              <div
                className="h-full shodepso-cyan-gradient rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, liveClaimedPercent)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="mt-2.5 flex items-center justify-between text-[10px] font-bold">
            <span
              className={
                product.stock === 0
                  ? "text-rose-600 font-extrabold"
                  : product.stock <= 3
                  ? "text-amber-600 font-extrabold"
                  : "text-emerald-700"
              }
            >
              {product.stock > 0 ? `${product.stock} in stock` : "Out of Stock"}
            </span>
            <span className="text-slate-400">{product.soldCount} sold</span>
          </div>
        )}

        {/* Bottom Price + Instant Magnetic Add Button */}
        <div className="mt-auto pt-3.5 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <p className="text-base sm:text-lg font-extrabold text-[#091322] tabular-nums leading-none">
              {formatLKR(product.price)}
            </p>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <p className="text-[11px] text-slate-400 line-through tabular-nums mt-0.5">
                {formatLKR(product.compareAtPrice)}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => addToCart(product.id)}
            disabled={product.stock === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] disabled:bg-slate-300 text-white text-xs font-extrabold transition-all shadow-sm cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {product.stock > 0 ? "Add" : "Sold"}
          </button>
        </div>
      </div>
    </div>
  );
}
