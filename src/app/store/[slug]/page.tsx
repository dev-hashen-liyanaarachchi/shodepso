"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  MapPin,
  MessageSquare,
  Plus,
  Star,
  Truck,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/store/ProductCard";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn } from "@/lib/utils";

const STORE_PAGE_SIZE = 8;

export default function VendorStorefrontPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const {
    vendors,
    products,
    followedVendorIds,
    toggleFollowVendor,
    startVendorChat,
  } = useMarketplace();
  const [page, setPage] = useState(1);
  const [openingChat, setOpeningChat] = useState(false);

  const vendor = vendors.find((v) => v.slug === params.slug);

  if (!vendor) {
    return (
      <StoreShell>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-extrabold text-[#091322]">Store Not Found</h1>
          <Link
            href="/stores"
            className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-bold"
          >
            <ArrowLeft className="w-4 h-4" /> Browse Verified Stores
          </Link>
        </div>
      </StoreShell>
    );
  }

  const storeProducts = products.filter(
    (p) => p.vendorId === vendor.id && p.status === "active"
  );
  const isFollowing = followedVendorIds.includes(vendor.id);

  return (
    <StoreShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/stores"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#22A8E3] mb-5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> All Verified Stores
        </Link>

        {/* Branded Store Header */}
        <div className="rounded-[32px] shodepso-hero-bg text-white p-7 sm:p-9 border border-[#22A8E3]/30 shadow-xl mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-5">
              {vendor.logoUrl ? (
                <img
                  src={vendor.logoUrl}
                  alt={vendor.storeName}
                  className="w-18 h-18 sm:w-20 sm:h-20 rounded-3xl object-cover bg-white border-2 border-[#38BDF8]/50 shadow-lg shadow-[#22A8E3]/25 shrink-0"
                />
              ) : (
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-3xl shodepso-cyan-gradient text-white flex items-center justify-center text-2xl font-extrabold shadow-lg shadow-[#22A8E3]/30 shrink-0">
                  {vendor.accentInitials}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold">
                    {vendor.storeName}
                  </h1>
                  {vendor.verified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22A8E3]/20 border border-[#38BDF8]/40 text-[#38BDF8] text-[11px] font-bold">
                      <BadgeCheck className="w-3.5 h-3.5" /> Verified Seller
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-sky-100/80 mt-1 max-w-xl">
                  {vendor.description}
                </p>
                <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" /> {vendor.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />{" "}
                    {vendor.rating.toFixed(1)} ({vendor.reviewCount.toLocaleString()} reviews)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#38BDF8]" /> {vendor.shipOnTime}% On-Time Ship
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-[#38BDF8]" /> {vendor.responseRate}% Response
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={openingChat}
                  onClick={async () => {
                    setOpeningChat(true);
                    const convId = await startVendorChat({
                      vendorId: vendor.id,
                      vendorName: vendor.storeName,
                      subject: `Store Inquiry — ${vendor.storeName}`,
                    });
                    setOpeningChat(false);
                    if (convId) router.push(`/messages?c=${convId}`);
                  }}
                  className="px-5 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  <MessageSquare className="w-4 h-4 text-[#38BDF8]" />
                  {openingChat ? "Opening..." : "Chat with Store"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleFollowVendor(vendor.id)}
                  className={cn(
                    "px-6 py-3 rounded-2xl text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer",
                    isFollowing
                      ? "bg-white text-[#091322]"
                      : "shodepso-cyan-gradient text-white shadow-lg shadow-[#22A8E3]/30"
                  )}
                >
                  {isFollowing ? (
                    <>
                      <Check className="w-4 h-4 text-[#22A8E3]" /> Following Store
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" /> Follow Store
                    </>
                  )}
                </button>
              </div>
              <span className="text-[11px] text-sky-200/80">
                {vendor.followers.toLocaleString()} followers
              </span>
            </div>
          </div>
        </div>

        {/* Store Products */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-[#091322]">
            Store Catalog ({storeProducts.length})
          </h2>
        </div>

        {storeProducts.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
            This store hasn&apos;t published any active listings yet.
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {storeProducts
                .slice((page - 1) * STORE_PAGE_SIZE, page * STORE_PAGE_SIZE)
                .map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
            </div>
            <Pagination
              currentPage={page}
              totalItems={storeProducts.length}
              pageSize={STORE_PAGE_SIZE}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              itemLabel="products"
            />
          </div>
        )}
      </div>
    </StoreShell>
  );
}
