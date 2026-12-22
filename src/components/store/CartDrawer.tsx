"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatLKR } from "@/lib/utils";

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    settings,
    getProductById,
    getVendorById,
    updateCartQty,
    removeFromCart,
  } = useMarketplace();

  if (!cartOpen) return null;

  // Group items by Vendor (Multi-Vendor Split Package Experience)
  const groupedByVendor = cart.reduce<Record<string, typeof cart>>((acc, item) => {
    if (!acc[item.vendorId]) acc[item.vendorId] = [];
    acc[item.vendorId].push(item);
    return acc;
  }, {});

  const vendorIds = Object.keys(groupedByVendor);
  const freeShippingRemaining = Math.max(
    0,
    settings.freeShippingThreshold - cartSubtotal
  );
  const freeShippingProgress = Math.min(
    100,
    Math.round((cartSubtotal / settings.freeShippingThreshold) * 100)
  );

  return (
    <div className="fixed inset-0 z-[70] flex justify-end">
      <div
        className="fixed inset-0 bg-[#091322]/60 backdrop-blur-sm"
        onClick={() => setCartOpen(false)}
      />

      <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#091322] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-extrabold leading-tight">
                Multi-Vendor Cart
              </h2>
              <p className="text-[11px] text-sky-200/80">
                {vendorIds.length} Seller Package{vendorIds.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Close cart"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Free Shipping Promo Meter (only when Admin enables platform promo) OR Live Courier Info */}
        {settings.freeShippingEnabled ? (
          <div className="px-6 py-3.5 bg-[#EFF8FD] border-b border-[#22A8E3]/20">
            <div className="flex items-center gap-2 text-xs font-bold text-[#091322] mb-2">
              <Truck className="w-4 h-4 text-[#22A8E3] shrink-0" />
              {freeShippingRemaining > 0 ? (
                <span>
                  Add{" "}
                  <span className="text-[#0E89C2] font-extrabold">
                    {formatLKR(freeShippingRemaining)}
                  </span>{" "}
                  more for FREE Islandwide Shipping!
                </span>
              ) : (
                <span className="text-[#0E89C2] font-extrabold">
                  Unlocked! You qualify for FREE Islandwide Shipping.
                </span>
              )}
            </div>
            <div className="h-2 rounded-full bg-white overflow-hidden border border-[#22A8E3]/20">
              <div
                className="h-full shodepso-cyan-gradient rounded-full transition-all duration-500"
                style={{ width: `${freeShippingProgress}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="px-6 py-3 bg-[#EFF8FD] border-b border-[#22A8E3]/20 flex items-center gap-2 text-xs font-bold text-[#091322]">
            <Truck className="w-4 h-4 text-[#22A8E3] shrink-0" />
            <span>
              Islandwide Courier • Calculated by District &amp; Package Weight
            </span>
          </div>
        )}

        {/* Grouped Vendor Packages */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-3xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <h3 className="text-base font-extrabold text-[#091322]">
                Your cart is empty
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Explore trending multi-vendor products and flash drops across Sri Lanka.
              </p>
              <Link
                href="/shop"
                onClick={() => setCartOpen(false)}
                className="mt-5 px-5 py-2.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-bold"
              >
                Browse Marketplace
              </Link>
            </div>
          ) : (
            vendorIds.map((vendorId, pkgIdx) => {
              const vendor = getVendorById(vendorId);
              const items = groupedByVendor[vendorId];
              return (
                <div
                  key={vendorId}
                  className="rounded-2xl border border-slate-200 overflow-hidden bg-[#F9FCFE]"
                >
                  <div className="px-4 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#22A8E3]" />
                      <span className="text-[11px] font-bold text-slate-400">
                        Package {pkgIdx + 1}:
                      </span>
                      <span className="text-xs font-extrabold text-[#091322]">
                        {vendor?.storeName || "SHODEPSO Seller"}
                      </span>
                      {vendor?.verified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {vendor?.city}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const product = getProductById(item.productId);
                      if (!product) return null;
                      return (
                        <div
                          key={`${item.productId}-${item.selectedVariant}`}
                          className="p-3.5 flex gap-3 bg-white"
                        >
                          <img
                            src={product.images[0]}
                            alt={product.title}
                            className="w-16 h-16 rounded-xl object-cover bg-[#F4FAFE] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <Link
                              href={`/product/${product.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="text-xs font-bold text-[#091322] hover:text-[#22A8E3] line-clamp-2"
                            >
                              {product.title}
                            </Link>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {item.selectedVariant}
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="text-xs font-extrabold text-[#091322] tabular-nums">
                                {formatLKR(product.price * item.quantity)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(
                                      item.productId,
                                      item.selectedVariant,
                                      item.quantity - 1
                                    )
                                  }
                                  className="w-6 h-6 rounded-lg bg-[#EFF8FD] hover:bg-[#DFF2FC] text-[#091322] flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="text-xs font-bold w-5 text-center tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCartQty(
                                      item.productId,
                                      item.selectedVariant,
                                      item.quantity + 1
                                    )
                                  }
                                  className="w-6 h-6 rounded-lg bg-[#EFF8FD] hover:bg-[#DFF2FC] text-[#091322] flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeFromCart(item.productId, item.selectedVariant)
                                  }
                                  className="p-1 text-slate-400 hover:text-rose-500 ml-1 cursor-pointer"
                                  aria-label="Remove item"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Checkout Footer */}
        {cart.length > 0 && (
          <div className="p-6 border-t border-slate-200 bg-white space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Items Subtotal</span>
              <span className="font-bold text-[#091322] tabular-nums">
                {formatLKR(cartSubtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Estimated Delivery</span>
              <span className="font-bold text-[#0E89C2]">
                {settings.freeShippingEnabled && freeShippingRemaining === 0
                  ? "FREE"
                  : "By District & Weight"}
              </span>
            </div>
            <Link
              href="/checkout"
              onClick={() => setCartOpen(false)}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-sm font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 transition-all"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
