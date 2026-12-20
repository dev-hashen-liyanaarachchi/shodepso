"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BadgeCheck, Scale, ShoppingCart, Star, X } from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatLKR } from "@/lib/utils";

export function CompareTray() {
  const {
    compareIds,
    getProductById,
    getVendorById,
    toggleCompare,
    clearCompare,
    addToCart,
  } = useMarketplace();
  const [expanded, setExpanded] = useState(false);

  if (compareIds.length === 0) return null;

  const items = compareIds
    .map((id) => getProductById(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <>
      {/* Floating Bottom Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-2xl">
        <div className="bg-[#091322]/95 backdrop-blur-xl text-white rounded-2xl px-4 py-3 shadow-2xl border border-[#22A8E3]/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 overflow-x-auto">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#38BDF8] shrink-0">
              <Scale className="w-4 h-4" />
              <span>Compare ({items.length}/3)</span>
            </div>
            <div className="flex items-center gap-2">
              {items.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-1.5 bg-white/10 rounded-xl pl-1.5 pr-2 py-1 shrink-0"
                >
                  <img
                    src={p.images[0]}
                    alt={p.title}
                    className="w-6 h-6 rounded-md object-cover"
                  />
                  <span className="text-[11px] font-semibold max-w-[90px] truncate">
                    {p.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleCompare(p.id)}
                    className="text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="px-3.5 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
            >
              Compare Now
            </button>
            <button
              type="button"
              onClick={clearCompare}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              aria-label="Clear compare"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Full Side-by-Side Comparison Modal */}
      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/70 backdrop-blur-sm"
            onClick={() => setExpanded(false)}
          />
          <div className="relative z-10 w-full max-w-4xl max-h-[88vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/25 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#22A8E3]" />
                <h3 className="text-lg font-extrabold text-[#091322]">
                  Cross-Vendor Side-by-Side Comparison
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
              {items.map((product) => {
                const vendor = getVendorById(product.vendorId);
                return (
                  <div
                    key={product.id}
                    className="rounded-2xl border border-slate-200 p-4 flex flex-col justify-between bg-[#F9FCFE]"
                  >
                    <div>
                      <img
                        src={product.images[0]}
                        alt={product.title}
                        className="w-full aspect-[4/3] object-cover rounded-xl mb-3 bg-white"
                      />
                      <Link
                        href={`/product/${product.slug}`}
                        onClick={() => setExpanded(false)}
                        className="text-sm font-extrabold text-[#091322] hover:text-[#22A8E3]"
                      >
                        {product.title}
                      </Link>
                      <p className="text-lg font-extrabold text-[#0E89C2] mt-1 tabular-nums">
                        {formatLKR(product.price)}
                      </p>

                      <div className="mt-3 space-y-2 text-xs border-t border-slate-200/80 pt-3">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Seller</span>
                          <span className="font-bold text-[#091322] inline-flex items-center gap-1">
                            {vendor?.storeName}
                            {vendor?.verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Rating</span>
                          <span className="font-bold inline-flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            {product.rating.toFixed(1)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Warranty</span>
                          <span className="font-semibold text-right">
                            {product.warranty || "Standard"}
                          </span>
                        </div>
                        {Object.entries(product.specs)
                          .slice(0, 3)
                          .map(([k, v]) => (
                            <div key={k} className="flex justify-between gap-2">
                              <span className="text-slate-500 shrink-0">{k}</span>
                              <span className="font-semibold text-[#091322] text-right truncate">
                                {v}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        addToCart(product.id);
                        setExpanded(false);
                      }}
                      className="mt-4 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Add to Cart
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
