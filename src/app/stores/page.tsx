"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BadgeCheck, MapPin, Star, Store, Users } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";

const STORES_PAGE_SIZE = 9;

export default function StoresDirectoryPage() {
  const { vendors, products } = useMarketplace();
  const [page, setPage] = useState(1);
  const approvedVendors = vendors.filter((v) => v.status === "approved");

  return (
    <StoreShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="rounded-[32px] shodepso-hero-bg text-white p-8 mb-8 border border-[#22A8E3]/25 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
              <Store className="w-4 h-4" /> Official Seller Directory
            </span>
            <h1 className="text-3xl font-extrabold mt-1">
              Verified SHODEPSO Stores
            </h1>
            <p className="text-sm text-sky-100/80 mt-1">
              Every merchant is vetted for product authenticity, chat speed, and islandwide shipping reliability.
            </p>
          </div>
          <Link
            href="/auth?tab=seller"
            className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold w-fit shadow-lg shadow-[#22A8E3]/30"
          >
            Open Your Own Store
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {approvedVendors
            .slice((page - 1) * STORES_PAGE_SIZE, page * STORES_PAGE_SIZE)
            .map((vendor) => {
            const count = products.filter(
              (p) => p.vendorId === vendor.id && p.status === "active"
            ).length;

            return (
              <Link
                key={vendor.id}
                href={`/store/${vendor.slug}`}
                className="group rounded-3xl bg-white border border-slate-200 hover:border-[#22A8E3] p-6 shadow-sm hover:shadow-xl hover:shadow-[#22A8E3]/10 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-4">
                    {vendor.logoUrl ? (
                      <img
                        src={vendor.logoUrl}
                        alt={vendor.storeName}
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-200 bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#091322] group-hover:bg-[#22A8E3] text-[#38BDF8] group-hover:text-white flex items-center justify-center font-extrabold text-lg transition-colors shrink-0">
                        {vendor.accentInitials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-1.5 truncate">
                        {vendor.storeName}
                        {vendor.verified && (
                          <BadgeCheck className="w-4 h-4 text-[#22A8E3] shrink-0" />
                        )}
                      </h2>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#22A8E3]" />
                        {vendor.city}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 mt-4 leading-relaxed">
                    {vendor.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[#F7FBFE] py-2">
                    <p className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      {vendor.rating.toFixed(1)}
                    </p>
                    <p className="text-[10px] text-slate-400">Rating</p>
                  </div>
                  <div className="rounded-xl bg-[#F7FBFE] py-2">
                    <p className="text-xs font-extrabold text-[#0E89C2]">
                      {vendor.shipOnTime}%
                    </p>
                    <p className="text-[10px] text-slate-400">On-Time</p>
                  </div>
                  <div className="rounded-xl bg-[#F7FBFE] py-2">
                    <p className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#22A8E3]" />
                      {vendor.followers.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-400">{count} items</p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <Pagination
          currentPage={page}
          totalItems={approvedVendors.length}
          pageSize={STORES_PAGE_SIZE}
          onPageChange={(next) => {
            setPage(next);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          itemLabel="stores"
          className="mt-6"
        />
      </div>
    </StoreShell>
  );
}
