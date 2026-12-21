"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Search, Store, X } from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatLKR } from "@/lib/utils";

export function CommandSearchModal() {
  const { searchOpen, setSearchOpen, products, vendors, categories } = useMarketplace();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery("");
    }
  }, [searchOpen]);

  if (!searchOpen) return null;

  const q = query.trim().toLowerCase();
  const activeProducts = products.filter((p) => p.status === "active");
  const matchedProducts = q
    ? activeProducts
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            p.categorySlug.toLowerCase().includes(q)
        )
        .slice(0, 6)
    : activeProducts.slice(0, 4);

  const matchedVendors = vendors
    .filter(
      (v) =>
        v.status === "approved" &&
        (!q ||
          v.storeName.toLowerCase().includes(q) ||
          v.city.toLowerCase().includes(q))
    )
    .slice(0, 3);

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-16 sm:pt-24 px-4">
      <div
        className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
        onClick={() => setSearchOpen(false)}
      />

      <div className="relative z-10 w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 overflow-hidden">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <Search className="w-5 h-5 text-[#22A8E3] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, brands, categories or verified stores..."
            className="flex-1 text-sm font-medium text-[#091322] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Category Chips */}
        <div className="px-5 py-3 bg-[#F7FBFE] border-b border-slate-100 flex items-center gap-2 overflow-x-auto">
          {categories.slice(0, 6).map((c) => (
            <Link
              key={c.id}
              href={`/shop?category=${c.slug}`}
              onClick={() => setSearchOpen(false)}
              className="px-3 py-1 rounded-full bg-white hover:bg-[#22A8E3] hover:text-white border border-slate-200 text-[11px] font-bold text-[#091322] whitespace-nowrap transition-colors"
            >
              {c.name}
            </Link>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-5 space-y-5">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
              {q ? `Matching Products (${matchedProducts.length})` : "Trending Searches"}
            </p>
            {matchedProducts.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No products found for &ldquo;{query}&rdquo;. Try searching &ldquo;Samsung&rdquo;, &ldquo;Earbuds&rdquo;, or &ldquo;PS5&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {matchedProducts.map((p) => (
                  <Link
                    key={p.id}
                    href={`/product/${p.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-[#EFF8FD] transition-colors group"
                  >
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-12 h-12 rounded-xl object-cover bg-slate-100 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#091322] group-hover:text-[#0E89C2] truncate">
                        {p.title}
                      </p>
                      <p className="text-xs font-extrabold text-[#22A8E3] tabular-nums mt-0.5">
                        {formatLKR(p.price)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {matchedVendors.length > 0 && (
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
                Verified Stores
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {matchedVendors.map((v) => (
                  <Link
                    key={v.id}
                    href={`/store/${v.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-2.5 p-2.5 rounded-2xl border border-slate-200 hover:border-[#22A8E3] bg-white transition-colors"
                  >
                    {v.logoUrl ? (
                      <img
                        src={v.logoUrl}
                        alt={v.storeName}
                        className="w-9 h-9 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xl bg-[#091322] text-[#38BDF8] flex items-center justify-center text-xs font-extrabold shrink-0">
                        {v.accentInitials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#091322] flex items-center gap-1 truncate">
                        {v.storeName}
                        {v.verified && <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />}
                      </p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        <Store className="w-3 h-3" /> {v.city}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#F7FBFE] border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Press ESC or click outside to close</span>
          <Link
            href={q ? `/shop?q=${encodeURIComponent(q)}` : "/shop"}
            onClick={() => setSearchOpen(false)}
            className="inline-flex items-center gap-1 font-bold text-[#0E89C2] hover:underline"
          >
            View all marketplace results <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
