"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, Star } from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";

export function VendorTrustPods() {
  const { vendors, products } = useMarketplace();
  const approvedVendors = vendors.filter((v) => v.status === "approved");

  if (approvedVendors.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-end justify-between mb-5">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#22A8E3]">
            Verified Multi-Vendor Ecosystem
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#091322] tracking-tight mt-0.5">
            Top-Rated Seller Pods
          </h2>
        </div>
        <Link
          href="/stores"
          className="text-xs font-extrabold text-[#0E89C2] hover:text-[#091322] inline-flex items-center gap-1"
        >
          All Verified Stores <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {approvedVendors.slice(0, 4).map((vendor) => {
          const vendorItems = products.filter(
            (p) => p.vendorId === vendor.id && p.status === "active"
          );
          const radius = 22;
          const circumference = 2 * Math.PI * radius;
          const dashOffset =
            circumference - (vendor.shipOnTime / 100) * circumference;

          return (
            <Link
              key={vendor.id}
              href={`/store/${vendor.slug}`}
              className="group relative rounded-[26px] bg-white border border-slate-200/80 hover:border-[#22A8E3] p-5 shadow-xs hover:shadow-xl hover:shadow-[#22A8E3]/10 transition-all flex flex-col justify-between overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r={radius}
                      stroke="#EFF8FD"
                      strokeWidth="4"
                      fill="none"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r={radius}
                      stroke="#22A8E3"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      fill="none"
                    />
                  </svg>
                  {vendor.logoUrl ? (
                    <img
                      src={vendor.logoUrl}
                      alt={vendor.storeName}
                      className="absolute inset-2 w-10 h-10 rounded-full object-cover bg-white"
                    />
                  ) : (
                    <div className="absolute inset-2 rounded-full bg-[#091322] group-hover:bg-[#22A8E3] text-[#38BDF8] group-hover:text-white flex items-center justify-center text-xs font-extrabold transition-colors">
                      {vendor.accentInitials}
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-1 truncate">
                    {vendor.storeName}
                    {vendor.verified && (
                      <BadgeCheck className="w-4 h-4 text-[#22A8E3] shrink-0" />
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#22A8E3]" />
                    {vendor.city}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-xs font-extrabold text-[#0E89C2] block">
                    {vendor.shipOnTime}%
                  </span>
                  <span className="text-[9px] uppercase font-bold text-slate-400">
                    Trust
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 line-clamp-2 mt-3 leading-relaxed">
                {vendor.tagline}
              </p>

              <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between">
                <div className="flex -space-x-2">
                  {vendorItems.slice(0, 3).map((item) => (
                    <img
                      key={item.id}
                      src={item.images[0]}
                      alt=""
                      className="w-8 h-8 rounded-lg object-cover ring-2 ring-white bg-[#F4FAFE]"
                    />
                  ))}
                  {vendorItems.length > 0 && (
                    <span className="w-8 h-8 rounded-lg bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold flex items-center justify-center ring-2 ring-white">
                      {vendorItems.length}
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#091322]">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {vendor.rating.toFixed(1)}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
