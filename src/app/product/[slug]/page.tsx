"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Heart,
  Lock,
  MapPin,
  MessageSquare,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductOverviewRenderer } from "@/components/product/ProductOverviewRenderer";
import { ProductCard } from "@/components/store/ProductCard";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  calculateProductShipping,
  getActiveShippingZones,
} from "@/lib/shipping";
import { calcDiscountPercent, cn, formatLKR } from "@/lib/utils";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const {
    currentUser,
    products,
    reviews,
    settings,
    shippingZones,
    getVendorById,
    addToCart,
    setCartOpen,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    addReview,
    hasPurchasedProduct,
    hasReviewedProduct,
    startVendorChat,
  } = useMarketplace();
  const [openingChat, setOpeningChat] = useState(false);

  const product = products.find((p) => p.slug === params.slug);
  const vendor = product ? getVendorById(product.vendorId) : null;

  const [activeImage, setActiveImage] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [district, setDistrict] = useState<string>("Colombo");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  useEffect(() => {
    if (!product) return;
    const defaults: Record<string, string> = {};
    product.variants.forEach((v) => {
      if (v.options[0]) defaults[v.name] = v.options[0];
    });
    setSelectedOptions(defaults);
    setActiveImage(0);
  }, [product]);

  if (!product) {
    return (
      <StoreShell>
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-extrabold text-[#091322]">Product Not Found</h1>
          <p className="text-sm text-slate-500 mt-2">
            This listing may have been removed or updated by the seller.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Marketplace
          </Link>
        </div>
      </StoreShell>
    );
  }

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const related = products
    .filter(
      (p) =>
        p.status === "active" &&
        p.id !== product.id &&
        (p.categorySlug === product.categorySlug || p.vendorId === product.vendorId)
    )
    .slice(0, 4);

  const discount = calcDiscountPercent(product.price, product.compareAtPrice);
  const variantLabel = Object.values(selectedOptions).join(" / ") || "Standard";
  const activeZones = getActiveShippingZones(shippingZones);
  const shippingEst = calculateProductShipping({
    product,
    qty,
    district,
    zones: shippingZones,
    settings,
  });

  const canReview = Boolean(
    currentUser &&
      hasPurchasedProduct(product.id) &&
      !hasReviewedProduct(product.id)
  );
  const alreadyReviewed = Boolean(
    currentUser && hasReviewedProduct(product.id)
  );

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) return;
    const ok = await addReview(product.id, reviewRating, reviewText.trim());
    if (ok) setReviewText("");
  };

  return (
    <StoreShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#22A8E3] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Marketplace
        </Link>

        {/* Main 12-Col Detail Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-[32px] border border-slate-200/80 p-5 sm:p-8 shadow-sm">
          {/* Gallery (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="relative aspect-square rounded-3xl overflow-hidden bg-[#F4FAFE] border border-slate-100">
              <img
                src={product.images[activeImage] || product.images[0]}
                alt={product.title}
                className="w-full h-full object-cover"
              />
              {discount > 0 && (
                <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#22A8E3] text-white text-xs font-extrabold">
                  -{discount}% OFF
                </span>
              )}
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-2.5">
                {product.images.map((img, i) => (
                  <button
                    key={img}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    className={cn(
                      "w-20 h-20 rounded-2xl overflow-hidden border-2 cursor-pointer",
                      activeImage === i ? "border-[#22A8E3]" : "border-slate-200"
                    )}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info & Actions (4 cols) */}
          <div className="lg:col-span-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs">
                {product.badge && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#091322] text-white font-bold text-[11px]">
                    {product.badge}
                  </span>
                )}
                <span className="text-slate-400 font-medium">SKU: {product.sku}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322] mt-2 leading-tight">
                {product.title}
              </h1>

              <div className="flex items-center gap-3 mt-3 text-xs">
                <span className="inline-flex items-center gap-1 font-extrabold text-[#091322]">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  {product.rating.toFixed(1)}
                </span>
                <span className="text-slate-400">
                  {product.reviewCount.toLocaleString()} Ratings
                </span>
                <span className="text-slate-300">•</span>
                <span className="font-bold text-[#0E89C2]">
                  {product.soldCount.toLocaleString()} Sold
                </span>
              </div>

              {/* Price Box */}
              <div className="mt-5 p-4 rounded-2xl bg-[#EFF8FD] border border-[#22A8E3]/20">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-extrabold text-[#091322] tabular-nums">
                    {formatLKR(product.price)}
                  </span>
                  {product.compareAtPrice && (
                    <span className="text-sm text-slate-400 line-through tabular-nums">
                      {formatLKR(product.compareAtPrice)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-[#0E89C2] mt-1">
                  {product.stock > 0
                    ? `In Stock (${product.stock} units ready to ship)`
                    : "Currently Out of Stock"}
                </p>
              </div>

              {/* Variants */}
              {product.variants.length > 0 && (
                <div className="mt-5 space-y-4">
                  {product.variants.map((variant) => (
                    <div key={variant.name}>
                      <p className="text-xs font-bold text-slate-500 mb-2">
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
                                "px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer",
                                active
                                  ? "bg-[#091322] text-white border-[#091322]"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-[#22A8E3]"
                              )}
                            >
                              {active && (
                                <Check className="w-3 h-3 inline mr-1 text-[#38BDF8]" />
                              )}
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Qty + Actions */}
              <div className="mt-6 flex items-center gap-3">
                <div className="flex items-center border border-slate-200 rounded-2xl bg-[#F7FBFE]">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="px-3.5 py-3 text-sm font-bold text-[#091322] cursor-pointer"
                  >
                    -
                  </button>
                  <span className="px-3 text-sm font-extrabold tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                    className="px-3.5 py-3 text-sm font-bold text-[#091322] cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await addToCart(product.id, variantLabel, qty);
                    if (ok) setCartOpen(true);
                  }}
                  disabled={product.stock === 0}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl shodepso-cyan-gradient text-white text-sm font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 transition-all cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Add to Cart
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={cn(
                    "flex-1 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer",
                    wishlist.includes(product.id)
                      ? "bg-[#EFF8FD] border-[#22A8E3] text-[#0E89C2]"
                      : "border-slate-200 text-slate-700 hover:border-[#22A8E3]"
                  )}
                >
                  <Heart
                    className={cn(
                      "w-3.5 h-3.5",
                      wishlist.includes(product.id) && "fill-current"
                    )}
                  />
                  {wishlist.includes(product.id) ? "Saved" : "Save Wishlist"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleCompare(product.id)}
                  className={cn(
                    "flex-1 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer",
                    compareIds.includes(product.id)
                      ? "bg-[#091322] border-[#091322] text-[#38BDF8]"
                      : "border-slate-200 text-slate-700 hover:border-[#22A8E3]"
                  )}
                >
                  <Scale className="w-3.5 h-3.5" />
                  {compareIds.includes(product.id) ? "Comparing" : "Compare"}
                </button>
              </div>
            </div>
          </div>

          {/* Right Vendor Trust & Delivery Estimator Column (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            {/* Delivery Estimator (Live 25 Districts + Weight + Seller Mode) */}
            <div className="rounded-3xl bg-[#F7FBFE] border border-[#22A8E3]/20 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#091322] flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#22A8E3]" />
                  Islandwide Delivery
                </p>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#22A8E3]/25 text-[10px] font-extrabold text-[#0E89C2]">
                  {shippingEst.modeLabel}
                </span>
              </div>
              {!shippingEst.isDigital && (
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-200 pl-8 pr-3 py-2 text-xs font-semibold text-[#091322]"
                  >
                    {activeZones.map((z) => (
                      <option key={z.district} value={z.district}>
                        {z.district} ({z.eta})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Estimated ETA:</span>
                  <span className="font-bold text-[#091322]">
                    {shippingEst.eta}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Fee:</span>
                  <span
                    className={cn(
                      "font-extrabold tabular-nums",
                      shippingEst.isFree ? "text-emerald-600" : "text-[#0E89C2]"
                    )}
                  >
                    {shippingEst.isFree ? "FREE" : formatLKR(shippingEst.fee)}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  {shippingEst.detailText}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-200/70 text-[11px] text-slate-600 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#22A8E3] shrink-0" />
                <span>{product.warranty || "7-Day Easy Return & Buyer Guarantee"}</span>
              </div>
            </div>

            {/* Verified Vendor Card */}
            {vendor && (
              <div className="rounded-3xl shodepso-dark-card text-white p-5 space-y-4">
                <div className="flex items-center gap-3">
                  {vendor.logoUrl ? (
                    <img
                      src={vendor.logoUrl}
                      alt={vendor.storeName}
                      className="w-11 h-11 rounded-2xl object-cover bg-white border border-white/25 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-2xl bg-[#22A8E3] text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                      {vendor.accentInitials}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-sky-200/80 font-bold">
                      Sold &amp; Fulfilled By
                    </p>
                    <h3 className="text-sm font-extrabold flex items-center gap-1 truncate">
                      {vendor.storeName}
                      {vendor.verified && (
                        <BadgeCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      )}
                    </h3>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-white/5 rounded-2xl p-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#38BDF8]">
                      {vendor.rating.toFixed(1)}
                    </p>
                    <p className="text-[10px] text-slate-400">Rating</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      {vendor.shipOnTime}%
                    </p>
                    <p className="text-[10px] text-slate-400">On-Time</p>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-white">
                      {vendor.responseRate}%
                    </p>
                    <p className="text-[10px] text-slate-400">Chat</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={openingChat}
                    onClick={async () => {
                      setOpeningChat(true);
                      const convId = await startVendorChat({
                        vendorId: vendor.id,
                        vendorName: vendor.storeName,
                        subject: `Store Chat — ${vendor.storeName}`,
                      });
                      setOpeningChat(false);
                      if (convId) {
                        router.push(
                          `/messages?c=${convId}&product=${product.id}`
                        );
                      }
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold transition-all hover:brightness-105 cursor-pointer disabled:opacity-60"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    {openingChat ? "Opening Chat..." : "Chat with Seller"}
                  </button>
                  <Link
                    href={`/store/${vendor.slug}`}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-white text-xs font-bold transition-colors"
                  >
                    <Store className="w-3.5 h-3.5" />
                    Visit Seller Storefront
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Description, Specs & Verified Customer Reviews */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 space-y-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                <h2 className="text-lg font-extrabold text-[#091322]">
                  Product Overview
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold uppercase">
                  {product.condition || "Brand New"}
                </span>
              </div>
              <ProductOverviewRenderer content={product.description} />
            </div>

            <div>
              <h3 className="text-sm font-extrabold text-[#091322] mb-3 flex items-center gap-2">
                <span className="w-1 h-4 rounded-full bg-[#22A8E3]" />
                Technical Specifications
              </h3>
              <div className="rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 sm:grid-cols-2 bg-slate-100 gap-px">
                {Object.entries({
                  Condition: product.condition || "Brand New",
                  Warranty: product.warranty || "1 Year Seller Warranty",
                  ...(!shippingEst.isDigital
                    ? { "Package Weight": `${product.weightKg ?? 0.5} kg` }
                    : {}),
                  ...product.specs,
                }).map(([key, value]) => (
                  <div
                    key={key}
                    className="bg-white px-4 py-3 flex flex-col gap-0.5"
                  >
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {key}
                    </span>
                    <span className="text-xs font-bold text-[#091322]">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 space-y-5">
            <h2 className="text-lg font-extrabold text-[#091322]">
              Verified Buyer Reviews ({productReviews.length})
            </h2>

            {canReview ? (
              <form
                onSubmit={handleReviewSubmit}
                className="p-4 rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#0E89C2] inline-flex items-center gap-1">
                    <BadgeCheck className="w-4 h-4" /> Verified Purchase — Write Review
                  </span>
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className="cursor-pointer"
                      >
                        <Star
                          className={cn(
                            "w-4 h-4",
                            star <= reviewRating
                              ? "text-amber-400 fill-amber-400"
                              : "text-slate-300"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  required
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your honest experience with this product & seller..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs focus:outline-none focus:border-[#22A8E3]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  Post Verified Review
                </button>
              </form>
            ) : alreadyReviewed ? (
              <div className="p-4 rounded-2xl bg-[#EFF8FD] border border-[#22A8E3]/25 flex items-center justify-between gap-3 text-xs">
                <span className="font-bold text-[#091322] inline-flex items-center gap-1.5">
                  <BadgeCheck className="w-4 h-4 text-[#22A8E3]" />
                  You already reviewed this product.
                </span>
                <Link
                  href="/account?tab=reviews"
                  className="text-[#0E89C2] font-extrabold hover:underline shrink-0"
                >
                  My Reviews →
                </Link>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#F7FBFE] border border-slate-200 flex items-start gap-3 text-xs">
                <Lock className="w-4 h-4 text-[#22A8E3] shrink-0 mt-0.5" />
                <div>
                  <p className="font-extrabold text-[#091322]">
                    Verified Buyers Only
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    {currentUser
                      ? "Only customers who have purchased this product on SHODEPSO can post a review."
                      : "Sign in and purchase this product to leave a verified buyer review."}
                  </p>
                </div>
              </div>
            )}

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {productReviews.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Be the first to review this item!
                </p>
              ) : (
                productReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-2xl border border-slate-100 bg-[#F9FCFE]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#091322]">
                        {rev.customerName}
                      </span>
                      <span className="text-[10px] text-slate-400">{rev.createdAt}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star
                          key={i}
                          className="w-3 h-3 text-amber-400 fill-amber-400"
                        />
                      ))}
                      {rev.verifiedPurchase && (
                        <span className="ml-2 text-[10px] font-bold text-[#0E89C2]">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-extrabold text-[#091322] mb-5">
              You May Also Like
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </StoreShell>
  );
}
