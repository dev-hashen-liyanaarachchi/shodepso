"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Heart,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  RotateCcw,
  ShoppingCart,
  Smile,
  Star,
  Store,
  Trash2,
  XCircle,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { Pagination } from "@/components/ui/Pagination";
import { ReturnStatusChain } from "@/components/ui/ReturnStatusChain";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn, formatLKR, SRI_LANKA_DISTRICTS } from "@/lib/utils";

type AccountTab = "profile" | "wishlist" | "reviews" | "returns";

function AccountHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab") as AccountTab | null;

  const {
    authLoading,
    currentUser,
    signOut,
    updateAccountProfile,
    products,
    vendors,
    orders,
    reviews,
    returnRequests,
    wishlist,
    followedVendorIds,
    addToCart,
    setCartOpen,
    toggleWishlist,
    toggleFollowVendor,
    addReview,
    deleteReview,
    hasReviewedProduct,
    customerUnreadCount,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<AccountTab>(
    tabParam && ["profile", "wishlist", "reviews", "returns"].includes(tabParam)
      ? tabParam
      : "profile"
  );

  useEffect(() => {
    if (
      tabParam &&
      ["profile", "wishlist", "reviews", "returns"].includes(tabParam)
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Profile & Default Delivery Address form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Colombo");
  const [street, setStreet] = useState("");
  const [district, setDistrict] = useState("Colombo");
  const [postalCode, setPostalCode] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Inline Verified Review composer
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});
  const [submittingReviewId, setSubmittingReviewId] = useState<string | null>(
    null
  );

  // Pagination for Returns
  const [returnsPage, setReturnsPage] = useState(1);
  const RETURNS_PER_PAGE = 6;

  useEffect(() => {
    if (currentUser) {
      setName(currentUser.name);
      setPhone(currentUser.phone || "");
      setCity(currentUser.city || "Colombo");
      setStreet(currentUser.defaultAddress?.street || "");
      setDistrict(currentUser.defaultAddress?.district || "Colombo");
      setPostalCode(currentUser.defaultAddress?.postalCode || "");
    }
  }, [currentUser]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist]
  );

  const followedStores = useMemo(
    () => vendors.filter((v) => followedVendorIds.includes(v.id)),
    [vendors, followedVendorIds]
  );

  const myOrders = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter(
      (o) =>
        o.customerId === currentUser.id ||
        o.customerEmail.toLowerCase() === currentUser.email.toLowerCase()
    );
  }, [orders, currentUser]);

  // Unique purchased non-cancelled products eligible for review
  const toBeReviewedProducts = useMemo(() => {
    if (!currentUser) return [];
    const seen = new Set<string>();
    const list: {
      productId: string;
      title: string;
      image: string;
      slug?: string;
    }[] = [];

    for (const order of myOrders) {
      for (const item of order.items) {
        if (
          item.productId &&
          item.status !== "cancelled" &&
          !seen.has(item.productId) &&
          !hasReviewedProduct(item.productId)
        ) {
          seen.add(item.productId);
          const prod = products.find((p) => p.id === item.productId);
          list.push({
            productId: item.productId,
            title: prod?.title || item.productTitle,
            image: prod?.images[0] || item.productImage,
            slug: prod?.slug,
          });
        }
      }
    }
    return list;
  }, [currentUser, myOrders, products, hasReviewedProduct]);

  const myReviews = useMemo(() => {
    if (!currentUser) return [];
    return reviews.filter((r) => r.customerId === currentUser.id);
  }, [reviews, currentUser]);

  const myReturns = useMemo(() => {
    if (!currentUser) return [];
    return returnRequests.filter((r) => r.customerId === currentUser.id);
  }, [returnRequests, currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    await updateAccountProfile({
      name,
      phone,
      city,
      defaultAddress: { street, city, district, postalCode },
    });
    setSavingProfile(false);
  };

  const handleInlineReviewSubmit = async (productId: string) => {
    const draft = reviewDrafts[productId] || { rating: 5, comment: "" };
    if (!draft.comment.trim()) return;
    setSubmittingReviewId(productId);
    const ok = await addReview(productId, draft.rating, draft.comment);
    setSubmittingReviewId(null);
    if (ok) {
      setReviewDrafts((prev) => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <Loader2 className="w-8 h-8 text-[#22A8E3] animate-spin mx-auto" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            Sign In to Manage Your Account
          </h1>
          <p className="text-xs text-slate-500">
            Access your orders, wishlist, followed stores, verified reviews, and
            returns from any device.
          </p>
          <Link
            href="/auth"
            className="inline-block px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
          >
            Sign In / Register
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left Account Sidebar (Matching Exact 6 Menu Items) */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-3xl bg-[#091322] text-white p-5 shadow-lg border border-[#22A8E3]/25">
            <div className="flex items-center gap-3 pb-4 border-b border-white/10">
              <div className="w-11 h-11 rounded-2xl shodepso-cyan-gradient text-white flex items-center justify-center font-extrabold text-sm shrink-0">
                {currentUser.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold truncate">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-sky-200/80 truncate">
                  {currentUser.email}
                </p>
              </div>
            </div>

            <nav className="mt-4 space-y-1">
              <button
                type="button"
                onClick={() => setActiveTab("profile")}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  activeTab === "profile"
                    ? "shodepso-cyan-gradient text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <Smile className="w-4 h-4" />
                Manage My Account
              </button>

              <Link
                href="/orders"
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white transition-all"
              >
                <span className="flex items-center gap-2.5">
                  <Package className="w-4 h-4 text-[#38BDF8]" />
                  My Orders
                </span>
                {myOrders.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-extrabold text-[#38BDF8]">
                    {myOrders.length}
                  </span>
                )}
              </Link>

              <Link
                href="/messages"
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white transition-all"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#38BDF8]" />
                  Messages &amp; Complaints
                </span>
                {customerUnreadCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold">
                    {customerUnreadCount}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setActiveTab("wishlist")}
                className={cn(
                  "w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  activeTab === "wishlist"
                    ? "shodepso-cyan-gradient text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4" />
                  Wishlist &amp; Followed
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-extrabold">
                  {wishlistProducts.length + followedStores.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("reviews")}
                className={cn(
                  "w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  activeTab === "reviews"
                    ? "shodepso-cyan-gradient text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Star className="w-4 h-4" />
                  My Reviews
                </span>
                {toBeReviewedProducts.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-extrabold">
                    {toBeReviewedProducts.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("returns")}
                className={cn(
                  "w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  activeTab === "returns"
                    ? "shodepso-cyan-gradient text-white shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <XCircle className="w-4 h-4" />
                  Returns &amp; Cancellations
                </span>
                {myReturns.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-extrabold">
                    {myReturns.length}
                  </span>
                )}
              </button>

              <div className="pt-2 mt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    router.push("/");
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/20 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            </nav>
          </div>
        </aside>

        {/* Right Main Content */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. MANAGE MY ACCOUNT */}
          {activeTab === "profile" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {[
                  { label: "Total Orders", value: myOrders.length, href: "/orders" },
                  {
                    label: "Wishlist Items",
                    value: wishlistProducts.length,
                    tab: "wishlist" as AccountTab,
                  },
                  {
                    label: "Followed Stores",
                    value: followedStores.length,
                    tab: "wishlist" as AccountTab,
                  },
                  {
                    label: "My Reviews",
                    value: myReviews.length,
                    tab: "reviews" as AccountTab,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    onClick={() =>
                      card.href
                        ? router.push(card.href)
                        : card.tab && setActiveTab(card.tab)
                    }
                    className="rounded-2xl bg-white border border-slate-200/80 hover:border-[#22A8E3] p-4 shadow-xs cursor-pointer transition-all"
                  >
                    <p className="text-[11px] font-bold text-slate-500">
                      {card.label}
                    </p>
                    <p className="text-2xl font-extrabold text-[#091322] mt-1 tabular-nums">
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleSaveProfile}
                className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-5"
              >
                <div>
                  <h1 className="text-lg font-extrabold text-[#091322]">
                    Personal Profile &amp; Default Delivery Address
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Saved in Supabase — auto-fills your checkout form automatically
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Full Name
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Mobile Number
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+94 77 123 4567"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Street Address / Apartment
                    </label>
                    <input
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="42/B Havelock Road"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      City / Town
                    </label>
                    <input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      District
                    </label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    >
                      {SRI_LANKA_DISTRICTS.map((d) => (
                        <option key={d.name} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Postal Code
                    </label>
                    <input
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="00500"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-md shadow-[#22A8E3]/25 cursor-pointer disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Account Changes"}
                </button>
              </form>
            </div>
          )}

          {/* 2. MY WISHLIST & FOLLOWED STORES */}
          {activeTab === "wishlist" && (
            <div className="space-y-6">
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Heart className="w-5 h-5 text-[#22A8E3]" />
                  My Wishlist ({wishlistProducts.length})
                </h2>

                {wishlistProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Your wishlist is empty. Tap the heart icon on any product to
                    save it here!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {wishlistProducts.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-slate-200 p-3.5 flex gap-3.5 bg-[#F9FCFE]"
                      >
                        <Link
                          href={`/product/${p.slug}`}
                          className="w-20 h-20 rounded-xl overflow-hidden bg-white shrink-0"
                        >
                          <img
                            src={p.images[0]}
                            alt={p.title}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <Link
                              href={`/product/${p.slug}`}
                              className="text-xs font-extrabold text-[#091322] hover:text-[#22A8E3] line-clamp-2"
                            >
                              {p.title}
                            </Link>
                            <p className="text-sm font-extrabold text-[#0E89C2] mt-1 tabular-nums">
                              {formatLKR(p.price)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await addToCart(p.id);
                                if (ok) setCartOpen(true);
                              }}
                              className="flex-1 py-1.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ShoppingCart className="w-3 h-3" /> Add to Cart
                            </button>
                            <button
                              type="button"
                              onClick={() => void toggleWishlist(p.id)}
                              className="p-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              aria-label="Remove from wishlist"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Store className="w-5 h-5 text-[#22A8E3]" />
                  Followed Stores ({followedStores.length})
                </h2>

                {followedStores.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    You are not following any stores yet. Visit{" "}
                    <Link
                      href="/stores"
                      className="text-[#0E89C2] font-bold hover:underline"
                    >
                      Verified Stores
                    </Link>{" "}
                    to follow your favorite sellers!
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {followedStores.map((v) => (
                      <div
                        key={v.id}
                        className="rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 bg-[#F9FCFE]"
                      >
                        <Link
                          href={`/store/${v.slug}`}
                          className="flex items-center gap-3 min-w-0"
                        >
                          {v.logoUrl ? (
                            <img
                              src={v.logoUrl}
                              alt={v.storeName}
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-[#091322] text-[#38BDF8] flex items-center justify-center font-extrabold text-sm shrink-0">
                              {v.accentInitials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#091322] flex items-center gap-1 truncate">
                              {v.storeName}
                              {v.verified && (
                                <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                              )}
                            </p>
                            <p className="text-[11px] text-slate-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#22A8E3]" />
                              {v.city} • {v.followers} followers
                            </p>
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => void toggleFollowVendor(v.id)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-[11px] font-bold text-slate-600 shrink-0 cursor-pointer"
                        >
                          Unfollow
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. MY REVIEWS (Verified Purchases Only) */}
          {activeTab === "reviews" && (
            <div className="space-y-6">
              {/* Eligible Purchased Products Pending Review */}
              <div className="rounded-3xl bg-white border border-[#22A8E3]/25 p-6 shadow-sm space-y-4">
                <div>
                  <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                    To Be Reviewed — Verified Purchases (
                    {toBeReviewedProducts.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Only products you have actually purchased on SHODEPSO appear
                    here for verified reviews.
                  </p>
                </div>

                {toBeReviewedProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-5 text-center">
                    No pending products to review right now.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {toBeReviewedProducts.map((item) => {
                      const draft = reviewDrafts[item.productId] || {
                        rating: 5,
                        comment: "",
                      };
                      return (
                        <div
                          key={item.productId}
                          className="rounded-2xl border border-slate-200 bg-[#F7FBFE] p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.image}
                                alt={item.title}
                                className="w-12 h-12 rounded-xl object-cover bg-white"
                              />
                              <div>
                                <p className="text-xs font-extrabold text-[#091322]">
                                  {item.title}
                                </p>
                                <span className="text-[10px] font-bold text-[#0E89C2] inline-flex items-center gap-1">
                                  <BadgeCheck className="w-3 h-3" /> Verified
                                  Purchase
                                </span>
                              </div>
                            </div>

                            <div className="flex gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() =>
                                    setReviewDrafts((prev) => ({
                                      ...prev,
                                      [item.productId]: { ...draft, rating: s },
                                    }))
                                  }
                                  className="cursor-pointer"
                                >
                                  <Star
                                    className={cn(
                                      "w-4 h-4",
                                      s <= draft.rating
                                        ? "text-amber-400 fill-amber-400"
                                        : "text-slate-300"
                                    )}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              value={draft.comment}
                              onChange={(e) =>
                                setReviewDrafts((prev) => ({
                                  ...prev,
                                  [item.productId]: {
                                    ...draft,
                                    comment: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Write your honest feedback about this product..."
                              className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium"
                            />
                            <button
                              type="button"
                              disabled={
                                submittingReviewId === item.productId ||
                                !draft.comment.trim()
                              }
                              onClick={() =>
                                void handleInlineReviewSubmit(item.productId)
                              }
                              className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              {submittingReviewId === item.productId
                                ? "Posting..."
                                : "Post Review"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Published Review History */}
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-[#091322]">
                  My Published Reviews ({myReviews.length})
                </h2>

                {myReviews.length === 0 ? (
                  <p className="text-xs text-slate-500 py-5 text-center">
                    You haven&apos;t posted any product reviews yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myReviews.map((rev) => {
                      const prod = products.find((p) => p.id === rev.productId);
                      return (
                        <div
                          key={rev.id}
                          className="rounded-2xl border border-slate-100 bg-[#F9FCFE] p-4 flex items-start justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <p className="text-xs font-extrabold text-[#091322]">
                              {prod?.title || "Product"}
                            </p>
                            <div className="flex items-center gap-1">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star
                                  key={i}
                                  className="w-3.5 h-3.5 text-amber-400 fill-amber-400"
                                />
                              ))}
                              <span className="ml-2 text-[10px] text-slate-400">
                                {rev.createdAt}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 pt-1">
                              {rev.comment}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void deleteReview(rev.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            title="Delete review"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. MY RETURNS & CANCELLATIONS */}
          {activeTab === "returns" && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                      <RotateCcw className="w-5 h-5 text-[#22A8E3]" />
                      My Returns &amp; Cancellations ({myReturns.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Cancel pending orders or request returns on delivered items
                      from{" "}
                      <Link
                        href="/orders"
                        className="text-[#0E89C2] font-bold hover:underline"
                      >
                        My Orders
                      </Link>
                      .
                    </p>
                  </div>
                </div>

                {myReturns.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    You have no returns or cancellations on record.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myReturns
                      .slice(
                        (returnsPage - 1) * RETURNS_PER_PAGE,
                        returnsPage * RETURNS_PER_PAGE
                      )
                      .map((rr) => (
                        <div
                          key={rr.id}
                          className="rounded-2xl border border-slate-200 bg-[#F9FCFE] p-4 sm:p-5 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <img
                                src={rr.productImage}
                                alt={rr.productTitle}
                                className="w-14 h-14 rounded-xl object-cover bg-white border border-slate-100 shrink-0"
                              />
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-extrabold text-[#0E89C2]">
                                    {rr.orderNumber}
                                  </span>
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                      rr.requestType === "cancellation"
                                        ? "bg-rose-50 text-rose-700"
                                        : "bg-amber-50 text-amber-800"
                                    )}
                                  >
                                    {rr.requestType}
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {rr.createdAt}
                                  </span>
                                </div>
                                <p className="text-xs font-extrabold text-[#091322] mt-1">
                                  {rr.productTitle}
                                </p>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  Reason: {rr.reason} •{" "}
                                  <strong className="text-[#091322]">
                                    {formatLKR(rr.amount)}
                                  </strong>
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Visual Step-by-Step Progress Chain */}
                          <ReturnStatusChain
                            status={rr.status}
                            requestType={rr.requestType}
                          />
                        </div>
                      ))}
                  </div>
                )}
              </div>

              <Pagination
                currentPage={returnsPage}
                totalItems={myReturns.length}
                pageSize={RETURNS_PER_PAGE}
                onPageChange={setReturnsPage}
                itemLabel="requests"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <StoreShell>
      <Suspense
        fallback={
          <div className="p-16 text-center text-sm text-slate-500">
            Loading your account...
          </div>
        }
      >
        <AccountHubContent />
      </Suspense>
    </StoreShell>
  );
}
