"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Check,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  X,
} from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

export function QuickViewModal() {
  const {
    quickViewProductId,
    setQuickViewProductId,
    getProductById,
    getVendorById,
    addToCart,
    setCartOpen,
  } = useMarketplace();

  const product = quickViewProductId ? getProductById(quickViewProductId) : null;
  const vendor = product ? getVendorById(product.vendorId) : null;

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!product) return;
    const defaults: Record<string, string> = {};
    product.variants.forEach((v) => {
      if (v.options[0]) defaults[v.name] = v.options[0];
    });
    setSelectedOptions(defaults);
  }, [product]);

  if (!product) return null;

  const discount = calcDiscountPercent(product.price, product.compareAtPrice);
  const variantLabel = Object.values(selectedOptions).join(" / ") || "Standard";

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
        onClick={() => setQuickViewProductId(null)}
      />

      <div className="relative z-10 w-full max-w-3xl bg-white rounded-[28px] shadow-2xl overflow-hidden border border-[#22A8E3]/25 grid grid-cols-1 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setQuickViewProductId(null)}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/90 hover:bg-[#091322] hover:text-white text-[#091322] flex items-center justify-center shadow-md cursor-pointer"
          aria-label="Close quick view"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Image */}
        <div className="relative bg-[#F4FAFE] p-6 flex items-center justify-center">
          <img
            src={product.images[0]}
            alt={product.title}
            className="w-full aspect-square object-cover rounded-2xl shadow-sm"
          />
          {discount > 0 && (
            <span className="absolute top-8 left-8 px-3 py-1 rounded-full bg-[#22A8E3] text-white text-xs font-extrabold">
              Save {discount}%
            </span>
          )}
        </div>

        {/* Right Info */}
        <div className="p-6 flex flex-col justify-between">
          <div>
            {vendor && (
              <Link
                href={`/store/${vendor.slug}`}
                onClick={() => setQuickViewProductId(null)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0E89C2] hover:underline"
              >
                <span>{vendor.storeName}</span>
                {vendor.verified && <BadgeCheck className="w-3.5 h-3.5" />}
              </Link>
            )}

            <h3 className="text-xl font-extrabold text-[#091322] mt-1.5 leading-snug">
              {product.title}
            </h3>

            <div className="flex items-center gap-3 mt-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#091322]">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                {product.rating.toFixed(1)}
              </span>
              <span className="text-slate-400">
                {product.reviewCount.toLocaleString()} reviews
              </span>
              <span className="text-emerald-600 font-bold">
                {product.stock} in stock
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-4">
              <span className="text-2xl font-extrabold text-[#091322] tabular-nums">
                {formatLKR(product.price)}
              </span>
              {product.compareAtPrice && (
                <span className="text-sm text-slate-400 line-through tabular-nums">
                  {formatLKR(product.compareAtPrice)}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 leading-relaxed mt-3">
              {product.shortDescription}
            </p>

            {/* Variant Selectors */}
            {product.variants.length > 0 && (
              <div className="mt-4 space-y-3">
                {product.variants.map((variant) => (
                  <div key={variant.name}>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      {variant.name}:{" "}
                      <span className="text-[#091322]">{selectedOptions[variant.name]}</span>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {variant.options.map((opt) => {
                        const active = selectedOptions[variant.name] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSelectedOptions((prev) => ({
                                ...prev,
                                [variant.name]: opt,
                              }))
                            }
                            className={cn(
                              "px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                              active
                                ? "bg-[#091322] text-white border-[#091322]"
                                : "bg-white text-slate-700 border-slate-200 hover:border-[#22A8E3]"
                            )}
                          >
                            {active && <Check className="w-3 h-3 inline mr-1 text-[#38BDF8]" />}
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                {product.warranty || "Verified Warranty"}
              </span>
              <span className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#22A8E3]" />
                Islandwide Express
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2.5">
            <button
              type="button"
              onClick={async () => {
                const ok = await addToCart(product.id, variantLabel, 1);
                setQuickViewProductId(null);
                if (ok) setCartOpen(true);
              }}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              Add to Cart
            </button>
            <Link
              href={`/product/${product.slug}`}
              onClick={() => setQuickViewProductId(null)}
              className="px-4 py-3 rounded-2xl bg-[#EFF8FD] hover:bg-[#DFF2FC] text-[#091322] text-xs font-bold"
            >
              Full Details
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
