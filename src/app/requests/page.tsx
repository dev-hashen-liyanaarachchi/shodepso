"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  ImagePlus,
  Loader2,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Trash2,
  TrendingDown,
  Trophy,
  Truck,
  X,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import { BuyerRequest, BuyerRequestOffer } from "@/types/marketplace";
import { cn, formatLKR, SRI_LANKA_DISTRICTS } from "@/lib/utils";

const OPEN_PAGE_SIZE = 6;
const FULFILLED_PAGE_SIZE = 9;

export default function BuyerRequestsPage() {
  const router = useRouter();
  const {
    currentUser,
    categories,
    vendors,
    products,
    buyerRequests,
    refreshBuyerRequests,
    createBuyerRequest,
    submitBuyerOffer,
    acceptBuyerOffer,
    closeBuyerRequest,
    deleteBuyerRequest,
    startVendorChat,
    addToCart,
    setCartOpen,
    notify,
  } = useMarketplace();

  const [tab, setTab] = useState<"open" | "mine" | "fulfilled">("open");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);

  // Collapsible offers state for Open / My Requests cards
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  // Deal Details & All Offers Modal (primarily for compact Fulfilled Deals grid)
  const [detailModalReqId, setDetailModalReqId] = useState<string | null>(null);

  // Post New Buyer Request Modal
  const [postOpen, setPostOpen] = useState(false);
  const [reqTitle, setReqTitle] = useState("");
  const [reqCat, setReqCat] = useState("mobiles-tablets");
  const [reqBudget, setReqBudget] = useState("");
  const [reqDistrict, setReqDistrict] = useState("Colombo");
  const [reqDesc, setReqDesc] = useState("");
  const [reqImageFile, setReqImageFile] = useState<File | null>(null);
  const [reqImagePreview, setReqImagePreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  // Seller Submit Offer Modal
  const [offerModalReq, setOfferModalReq] = useState<BuyerRequest | null>(null);
  const [offerPrice, setOfferPrice] = useState("");
  const [offerEta, setOfferEta] = useState("1–2 Days Express");
  const [offerProductId, setOfferProductId] = useState("");
  const [offerMsg, setOfferMsg] = useState("");
  const [submittingOffer, setSubmittingOffer] = useState(false);

  // My Approved Vendor Store (if signed-in user owns an approved store)
  const myApprovedVendor = useMemo(() => {
    if (!currentUser) return null;
    return (
      vendors.find(
        (v) => v.ownerId === currentUser.id && v.status === "approved"
      ) || null
    );
  }, [currentUser, vendors]);

  const myVendorProducts = useMemo(() => {
    if (!myApprovedVendor) return [];
    return products.filter(
      (p) => p.vendorId === myApprovedVendor.id && p.status === "active"
    );
  }, [myApprovedVendor, products]);

  const pageSize = tab === "fulfilled" ? FULFILLED_PAGE_SIZE : OPEN_PAGE_SIZE;

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return buyerRequests.filter((r) => {
      if (tab === "open" && r.status !== "open") return false;
      if (tab === "fulfilled" && r.status !== "fulfilled") return false;
      if (tab === "mine" && (!currentUser || r.customerId !== currentUser.id))
        return false;
      if (catFilter !== "all" && r.categorySlug !== catFilter) return false;
      if (districtFilter !== "all" && r.district !== districtFilter)
        return false;
      if (q) {
        const hay =
          `${r.title} ${r.description} ${r.customerName} ${r.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [buyerRequests, tab, currentUser, catFilter, districtFilter, search]);

  const paginatedRequests = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRequests.slice(start, start + pageSize);
  }, [filteredRequests, page, pageSize]);

  const openCount = buyerRequests.filter((r) => r.status === "open").length;
  const fulfilledCount = buyerRequests.filter(
    (r) => r.status === "fulfilled"
  ).length;
  const myCount = currentUser
    ? buyerRequests.filter((r) => r.customerId === currentUser.id).length
    : 0;
  const totalOffersCount = buyerRequests.reduce(
    (s, r) => s + r.offers.length,
    0
  );

  const activeDetailReq = useMemo(
    () =>
      detailModalReqId
        ? buyerRequests.find((r) => r.id === detailModalReqId) || null
        : null,
    [buyerRequests, detailModalReqId]
  );

  const toggleExpand = (reqId: string) => {
    setExpandedIds((prev) =>
      prev.includes(reqId)
        ? prev.filter((id) => id !== reqId)
        : [...prev, reqId]
    );
  };

  const handleOpenPostModal = () => {
    if (!currentUser) {
      notify("Please sign in to post a Buyer Request.", "warning");
      router.push("/auth");
      return;
    }
    if (categories.length > 0 && !categories.some((c) => c.slug === reqCat)) {
      setReqCat(categories[0].slug);
    }
    setPostOpen(true);
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim() || !reqDesc.trim() || posting) return;
    setPosting(true);
    const ok = await createBuyerRequest({
      title: reqTitle,
      description: reqDesc,
      categorySlug: reqCat,
      budgetMax: Math.max(100, Number(reqBudget) || 5000),
      district: reqDistrict,
      referenceImageFile: reqImageFile,
    });
    setPosting(false);
    if (ok) {
      setPostOpen(false);
      setReqTitle("");
      setReqBudget("");
      setReqDesc("");
      setReqImageFile(null);
      setReqImagePreview(null);
      setTab("open");
      setPage(1);
    }
  };

  const handleOpenOfferModal = (req: BuyerRequest) => {
    if (!myApprovedVendor) {
      notify(
        "Only approved Verified Seller stores can submit competing offers.",
        "warning"
      );
      return;
    }
    const existing = req.offers.find((o) => o.vendorId === myApprovedVendor.id);
    setOfferModalReq(req);
    setOfferPrice(
      existing
        ? String(existing.offerPrice)
        : String(Math.round(req.budgetMax * 0.95))
    );
    setOfferEta(existing?.deliveryEta || "1–2 Days Express");
    setOfferProductId(existing?.productId || "");
    setOfferMsg(
      existing?.message ||
        `Hi ${req.customerName}, we have this ready in stock at ${myApprovedVendor.storeName} with official warranty!`
    );
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerModalReq || !myApprovedVendor || submittingOffer) return;
    setSubmittingOffer(true);
    const ok = await submitBuyerOffer({
      requestId: offerModalReq.id,
      vendorId: myApprovedVendor.id,
      offerPrice: Math.max(1, Number(offerPrice) || 1000),
      deliveryEta: offerEta,
      productId: offerProductId || null,
      message: offerMsg,
    });
    setSubmittingOffer(false);
    if (ok) {
      setOfferModalReq(null);
    }
  };

  const handleChatWithOfferVendor = async (
    req: BuyerRequest,
    offer: BuyerRequestOffer
  ) => {
    const linkedProd = offer.productId
      ? products.find((p) => p.id === offer.productId)
      : null;
    const convId = await startVendorChat({
      vendorId: offer.vendorId,
      vendorName: offer.vendorName,
      subject: `Store Chat — ${offer.vendorName}`,
      initialMessage: `Hi ${offer.vendorName}, I saw your offer of ${formatLKR(offer.offerPrice)} for the Buyer Request "${req.title}". Let's discuss!`,
    });
    if (convId) {
      setDetailModalReqId(null);
      router.push(
        linkedProd
          ? `/messages?c=${convId}&product=${linkedProd.id}`
          : `/messages?c=${convId}`
      );
    }
  };

  const getCategoryName = (slug: string) =>
    categories.find((c) => c.slug === slug)?.name || slug;

  const getWinningOffer = (req: BuyerRequest) =>
    req.offers.find(
      (o) => o.status === "accepted" || o.id === req.acceptedOfferId
    ) || null;

  const renderOfferCard = (
    req: BuyerRequest,
    offer: BuyerRequestOffer,
    lowestPrice: number | null,
    isOwner: boolean
  ) => {
    const linkedProd = offer.productId
      ? products.find((p) => p.id === offer.productId)
      : null;
    const isAccepted =
      offer.status === "accepted" || offer.id === req.acceptedOfferId;
    const isLowest =
      lowestPrice !== null &&
      offer.offerPrice === lowestPrice &&
      req.offers.length > 1;

    return (
      <div
        key={offer.id}
        className={cn(
          "rounded-2xl bg-white border p-3.5 space-y-2.5 transition-all",
          isAccepted
            ? "border-emerald-400 ring-2 ring-emerald-500/15 shadow-xs"
            : "border-slate-200/80"
        )}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/store/${offer.vendorSlug}`}
                className="text-xs font-extrabold text-[#091322] hover:text-[#22A8E3] inline-flex items-center gap-1"
              >
                {offer.vendorName}
                {offer.vendorVerified && (
                  <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                )}
              </Link>
              {isAccepted && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold">
                  <Trophy className="w-3 h-3" /> Accepted
                </span>
              )}
              {!isAccepted && isLowest && (
                <span className="px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold">
                  Best Price
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5">
              <Truck className="w-3 h-3 text-[#22A8E3]" />
              {offer.deliveryEta} •
              <Clock className="w-3 h-3 ml-0.5" />
              {offer.createdAt}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-sm sm:text-base font-extrabold text-[#0E89C2] tabular-nums">
              {formatLKR(offer.offerPrice)}
            </p>
            {offer.offerPrice <= req.budgetMax && (
              <span className="text-[10px] font-bold text-emerald-600">
                Within budget
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-600 bg-[#F9FCFE] rounded-xl px-2.5 py-2 border border-slate-100 leading-relaxed">
          {offer.message}
        </p>

        {linkedProd && (
          <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#EFF8FD]/60 border border-[#22A8E3]/20">
            <Link
              href={`/product/${linkedProd.slug}`}
              className="flex items-center gap-2 min-w-0 flex-1"
            >
              <img
                src={linkedProd.images[0]}
                alt={linkedProd.title}
                className="w-9 h-9 rounded-lg object-cover bg-white shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-[#091322] truncate">
                  {linkedProd.title}
                </p>
                <p className="text-[10px] font-bold text-[#0E89C2] inline-flex items-center gap-1">
                  View Listing <ExternalLink className="w-2.5 h-2.5" />
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={async () => {
                const ok = await addToCart(linkedProd.id);
                if (ok) {
                  setDetailModalReqId(null);
                  setCartOpen(true);
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ShoppingCart className="w-3 h-3" /> Buy
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {isOwner && req.status === "open" && (
            <button
              type="button"
              onClick={() => void acceptBuyerOffer(req.id, offer.id)}
              className="flex-1 py-2 px-3 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept Offer
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleChatWithOfferVendor(req, offer)}
            className="px-3 py-1.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat Store
          </button>
        </div>
      </div>
    );
  };

  return (
    <StoreShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Reverse Marketplace Hero Banner */}
        <div className="relative overflow-hidden rounded-[26px] sm:rounded-[30px] shodepso-hero-bg text-white p-5 sm:p-7 border border-[#22A8E3]/30 shadow-xl mb-6">
          <div className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full bg-[#22A8E3]/25 blur-3xl" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#22A8E3]/20 border border-[#38BDF8]/40 text-[#38BDF8] text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                SHODEPSO Reverse Marketplace
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Post What You Need.{" "}
                <span className="text-gradient-cyan-light">
                  Sellers Compete For You.
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-sky-100/80 leading-relaxed">
                Looking for a specific phone, sneaker size, laptop, or best
                price? Post your exact requirement &amp; budget — verified
                SHODEPSO stores send live competing offers straight to you!
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="px-3 py-1 rounded-full bg-white/10 font-bold text-sky-100">
                  {openCount} Open Request{openCount === 1 ? "" : "s"}
                </span>
                <span className="px-3 py-1 rounded-full bg-white/10 font-bold text-[#38BDF8]">
                  {totalOffersCount} Seller Offer
                  {totalOffersCount === 1 ? "" : "s"}
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 font-bold text-emerald-300 inline-flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  {fulfilledCount} Fulfilled Deal
                  {fulfilledCount === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleOpenPostModal}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-[#22A8E3]/30 hover:brightness-105 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Post a Buyer Request
              </button>
              <button
                type="button"
                onClick={async () => {
                  setRefreshing(true);
                  await refreshBuyerRequests();
                  setRefreshing(false);
                }}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                title="Refresh live board"
              >
                <RefreshCw
                  className={cn("w-4 h-4", refreshing && "animate-spin")}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Tabs & Live Filters Bar */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-3 sm:p-3.5 shadow-xs mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                ["open", `Open Board (${openCount})`],
                ["mine", `My Requests${currentUser ? ` (${myCount})` : ""}`],
                ["fulfilled", `Fulfilled Deals (${fulfilledCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setPage(1);
                }}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap shrink-0",
                  tab === key
                    ? "bg-[#091322] text-white shadow-sm"
                    : "bg-[#F4FAFE] text-slate-600 hover:text-[#091322]"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search requests..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] pl-8 pr-3 py-2 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => {
                setCatFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-bold text-[#091322]"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-bold text-[#091322]"
            >
              <option value="all">All Districts</option>
              {SRI_LANKA_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Requests Feed */}
        {filteredRequests.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-3">
            <Megaphone className="w-10 h-10 text-[#22A8E3] mx-auto" />
            <h2 className="text-base font-extrabold text-[#091322]">
              {tab === "mine"
                ? "You haven't posted any buyer requests yet"
                : tab === "fulfilled"
                ? "No fulfilled deals match your filters yet"
                : "No buyer requests match this view yet"}
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Be the first to post what you&apos;re looking for — verified
              SHODEPSO sellers will reply with their best prices!
            </p>
            <button
              type="button"
              onClick={handleOpenPostModal}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Post Your Request
            </button>
          </div>
        ) : tab === "fulfilled" ? (
          /* ================================================================
             COMPACT 3-COLUMN TROPHY GRID FOR FULFILLED DEALS (SCALES CLEANLY)
             ================================================================ */
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {paginatedRequests.map((req) => {
                const isOwner = currentUser?.id === req.customerId;
                const isAdmin = currentUser?.role === "admin";
                const winner = getWinningOffer(req);
                const savedAmount =
                  winner && winner.offerPrice < req.budgetMax
                    ? req.budgetMax - winner.offerPrice
                    : 0;
                const savedPct =
                  savedAmount > 0 && req.budgetMax > 0
                    ? Math.round((savedAmount / req.budgetMax) * 100)
                    : 0;

                return (
                  <div
                    key={req.id}
                    className="group rounded-2xl bg-white border border-slate-200/85 hover:border-[#22A8E3]/60 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
                  >
                    {/* Card Top Content */}
                    <div className="p-4 space-y-3">
                      {/* Top Status + Savings Pill Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-extrabold uppercase shrink-0">
                            <Trophy className="w-2.5 h-2.5" /> Fulfilled
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#F4FAFE] text-slate-600 text-[10px] font-bold truncate">
                            {getCategoryName(req.categorySlug)}
                          </span>
                        </div>

                        {savedAmount > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold shrink-0">
                            <TrendingDown className="w-2.5 h-2.5" />
                            Saved {savedPct}%
                          </span>
                        )}
                      </div>

                      {/* Thumbnail + Compact Title & Meta */}
                      <div className="flex items-start gap-3">
                        {req.referenceImageUrl ? (
                          <img
                            src={req.referenceImageUrl}
                            alt={req.title}
                            className="w-14 h-14 rounded-xl object-cover border border-slate-200 bg-[#F4FAFE] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center shrink-0">
                            <Trophy className="w-6 h-6" />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <h2 className="text-sm font-extrabold text-[#091322] line-clamp-1 group-hover:text-[#0E89C2] transition-colors">
                            {req.title}
                          </h2>
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {req.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1.5 text-[10px] font-semibold text-slate-400">
                            <span className="inline-flex items-center gap-0.5 text-slate-500">
                              <MapPin className="w-2.5 h-2.5 text-[#22A8E3]" />
                              {req.district}
                            </span>
                            <span>•</span>
                            <span className="truncate">{req.customerName}</span>
                          </div>
                        </div>
                      </div>

                      {/* Compact Winning Deal Price Strip */}
                      <div className="rounded-xl bg-[#F7FBFE] border border-slate-200/70 p-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                            Winning Deal
                          </p>
                          {winner ? (
                            <div className="flex items-baseline gap-1.5 flex-wrap">
                              <span className="text-sm font-extrabold text-[#091322] tabular-nums">
                                {formatLKR(winner.offerPrice)}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400 line-through tabular-nums">
                                {formatLKR(req.budgetMax)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm font-extrabold text-[#091322] tabular-nums">
                              {formatLKR(req.budgetMax)}
                            </span>
                          )}
                        </div>

                        {winner && (
                          <div className="text-right min-w-0">
                            <Link
                              href={`/store/${winner.vendorSlug}`}
                              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline inline-flex items-center gap-1 max-w-[130px]"
                            >
                              <span className="truncate">
                                {winner.vendorName}
                              </span>
                              {winner.vendorVerified && (
                                <BadgeCheck className="w-3 h-3 text-[#22A8E3] shrink-0" />
                              )}
                            </Link>
                            <p className="text-[10px] text-slate-400 truncate">
                              {winner.deliveryEta}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Compact Footer Action Row */}
                    <div className="px-4 py-2.5 bg-[#FAFCFF] border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailModalReqId(req.id)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#091322] hover:text-[#22A8E3] cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#22A8E3]" />
                        Details &amp; Offers ({req.offers.length})
                        <ArrowRight className="w-3 h-3" />
                      </button>

                      <div className="flex items-center gap-1.5">
                        {winner && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleChatWithOfferVendor(req, winner)
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            title={`Chat with ${winner.vendorName}`}
                          >
                            <MessageSquare className="w-3 h-3" />
                            Chat
                          </button>
                        )}
                        {(isOwner || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm("Delete this fulfilled deal?")
                              ) {
                                void deleteBuyerRequest(req.id);
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete request"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={page}
              totalItems={filteredRequests.length}
              pageSize={pageSize}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              itemLabel="fulfilled deals"
            />
          </div>
        ) : (
          /* ================================================================
             SLEEK COMPACT CARDS WITH COLLAPSIBLE OFFERS (OPEN & MY REQUESTS)
             ================================================================ */
          <div className="space-y-3.5">
            {paginatedRequests.map((req) => {
              const isOwner = currentUser?.id === req.customerId;
              const isAdmin = currentUser?.role === "admin";
              const canSendOffer =
                Boolean(myApprovedVendor) && !isOwner && req.status === "open";
              const myExistingOffer = myApprovedVendor
                ? req.offers.find((o) => o.vendorId === myApprovedVendor.id)
                : undefined;
              const lowestPrice =
                req.offers.length > 0
                  ? Math.min(...req.offers.map((o) => o.offerPrice))
                  : null;
              const winner = getWinningOffer(req);
              const isExpanded = expandedIds.includes(req.id);

              return (
                <div
                  key={req.id}
                  className="rounded-2xl bg-white border border-slate-200/85 hover:border-[#22A8E3]/40 shadow-xs transition-all overflow-hidden"
                >
                  {/* Compact Request Row */}
                  <div className="p-4 sm:p-5 flex flex-col md:flex-row gap-4 justify-between">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {req.referenceImageUrl ? (
                        <img
                          src={req.referenceImageUrl}
                          alt={req.title}
                          className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover border border-slate-200 bg-[#F4FAFE] shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center shrink-0">
                          <Megaphone className="w-6 h-6" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                              req.status === "open"
                                ? "bg-emerald-50 text-emerald-700"
                                : req.status === "fulfilled"
                                ? "bg-[#EFF8FD] text-[#0E89C2]"
                                : "bg-slate-100 text-slate-500"
                            )}
                          >
                            {req.status}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {getCategoryName(req.categorySlug)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                            <MapPin className="w-3 h-3 text-[#22A8E3]" />
                            {req.district}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            • <strong>{req.customerName}</strong> •{" "}
                            {req.createdAt}
                          </span>
                        </div>

                        <h2 className="text-sm sm:text-base font-extrabold text-[#091322] leading-snug">
                          {req.title}
                        </h2>
                        <p
                          className={cn(
                            "text-xs text-slate-600 leading-relaxed whitespace-pre-wrap",
                            !isExpanded && "line-clamp-2"
                          )}
                        >
                          {req.description}
                        </p>
                      </div>
                    </div>

                    {/* Right Budget + Actions */}
                    <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2.5 shrink-0 md:min-w-[185px] border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                      <div className="md:text-right">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Max Budget
                        </p>
                        <p className="text-lg font-extrabold text-[#091322] tabular-nums">
                          {formatLKR(req.budgetMax)}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {canSendOffer && (
                          <button
                            type="button"
                            onClick={() => handleOpenOfferModal(req)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-xs cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5" />
                            {myExistingOffer ? "Update Offer" : "Send Offer"}
                          </button>
                        )}
                        {(isOwner || isAdmin) && req.status === "open" && (
                          <button
                            type="button"
                            onClick={() => void closeBuyerRequest(req.id)}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                          >
                            Close
                          </button>
                        )}
                        {(isOwner || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm("Delete this buyer request?")
                              ) {
                                void deleteBuyerRequest(req.id);
                              }
                            }}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete request"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Competing Seller Offers Strip */}
                  <div className="bg-[#F7FBFE] border-t border-slate-100 px-4 sm:px-5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-extrabold text-slate-600 inline-flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-[#22A8E3]" />
                          {req.offers.length} Seller Offer
                          {req.offers.length === 1 ? "" : "s"}
                        </span>

                        {winner ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
                            <Trophy className="w-3 h-3" />
                            Won by {winner.vendorName} •{" "}
                            {formatLKR(winner.offerPrice)}
                          </span>
                        ) : lowestPrice !== null ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
                            Lowest: {formatLKR(lowestPrice)}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Waiting for verified seller offers...
                          </span>
                        )}
                      </div>

                      {req.offers.length > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(req.id)}
                          className={cn(
                            "inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors",
                            isExpanded
                              ? "bg-[#091322] text-white"
                              : "bg-white border border-slate-200 text-[#091322] hover:border-[#22A8E3] hover:text-[#0E89C2]"
                          )}
                        >
                          {isExpanded ? (
                            <>
                              Hide Offers
                              <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              View {req.offers.length} Offer
                              {req.offers.length === 1 ? "" : "s"}
                              <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && req.offers.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 mt-2.5 border-t border-slate-200/70">
                        {req.offers.map((offer) =>
                          renderOfferCard(req, offer, lowestPrice, isOwner)
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            <Pagination
              currentPage={page}
              totalItems={filteredRequests.length}
              pageSize={pageSize}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              itemLabel="requests"
            />
          </div>
        )}
      </div>

      {/* DEAL DETAILS & ALL OFFERS MODAL */}
      {activeDetailReq && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => setDetailModalReqId(null)}
          />
          <div className="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-md px-5 sm:px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold uppercase">
                    <Trophy className="w-3 h-3" /> {activeDetailReq.status}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                    {getCategoryName(activeDetailReq.categorySlug)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                    <MapPin className="w-3 h-3 text-[#22A8E3]" />
                    {activeDetailReq.district}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#091322] leading-snug">
                  {activeDetailReq.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setDetailModalReqId(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {activeDetailReq.referenceImageUrl && (
                  <img
                    src={activeDetailReq.referenceImageUrl}
                    alt={activeDetailReq.title}
                    className="w-24 h-24 rounded-2xl object-cover border border-slate-200 bg-[#F4FAFE] shrink-0"
                  />
                )}
                <div className="space-y-2 min-w-0 flex-1">
                  <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {activeDetailReq.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                    <span className="text-slate-500">
                      Posted by{" "}
                      <strong className="text-[#091322]">
                        {activeDetailReq.customerName}
                      </strong>{" "}
                      on {activeDetailReq.createdAt}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F4FAFE] text-[#091322] font-extrabold tabular-nums">
                      Max Budget: {formatLKR(activeDetailReq.budgetMax)}
                    </span>
                  </div>
                </div>
              </div>

              {/* All Competing Offers (Winning offer sorted first) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#22A8E3]" />
                    Competing Verified Seller Offers (
                    {activeDetailReq.offers.length})
                  </h4>
                  {activeDetailReq.offers.length > 0 && (
                    <span className="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                      Lowest:{" "}
                      {formatLKR(
                        Math.min(
                          ...activeDetailReq.offers.map((o) => o.offerPrice)
                        )
                      )}
                    </span>
                  )}
                </div>

                {activeDetailReq.offers.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No seller offers recorded.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {[...activeDetailReq.offers]
                      .sort((a, b) => {
                        const aWon =
                          a.status === "accepted" ||
                          a.id === activeDetailReq.acceptedOfferId
                            ? 1
                            : 0;
                        const bWon =
                          b.status === "accepted" ||
                          b.id === activeDetailReq.acceptedOfferId
                            ? 1
                            : 0;
                        if (aWon !== bWon) return bWon - aWon;
                        return a.offerPrice - b.offerPrice;
                      })
                      .map((offer) =>
                        renderOfferCard(
                          activeDetailReq,
                          offer,
                          Math.min(
                            ...activeDetailReq.offers.map((o) => o.offerPrice)
                          ),
                          currentUser?.id === activeDetailReq.customerId
                        )
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POST BUYER REQUEST MODAL */}
      {postOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !posting && setPostOpen(false)}
          />
          <form
            onSubmit={handleCreateRequest}
            className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-[#091322]">
                  Post a Buyer Request
                </h3>
                <p className="text-[11px] text-slate-500">
                  Verified SHODEPSO sellers will compete to give you the best
                  price!
                </p>
              </div>
              <button
                type="button"
                onClick={() => !posting && setPostOpen(false)}
                className="p-2 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                What are you looking for? *
              </label>
              <input
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g., iPhone 15 Pro 256GB Natural Titanium / Nike Size 42"
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Category
                </label>
                <select
                  value={reqCat}
                  onChange={(e) => setReqCat(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-semibold"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Max Budget (LKR) *
                </label>
                <input
                  required
                  type="number"
                  min={100}
                  value={reqBudget}
                  onChange={(e) => setReqBudget(e.target.value)}
                  placeholder="25000"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Delivery District
                </label>
                <select
                  value={reqDistrict}
                  onChange={(e) => setReqDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-semibold"
                >
                  {SRI_LANKA_DISTRICTS.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Exact Requirements (Color, Size, Warranty, Brand New / Used) *
              </label>
              <textarea
                required
                rows={3}
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                placeholder="Tell sellers exact specs, color, size, or delivery date needed..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Reference Photo (Optional — Cloudflare R2)
              </label>
              <label className="flex items-center gap-3 p-3 rounded-2xl border-2 border-dashed border-[#22A8E3]/35 bg-[#F7FBFE] hover:bg-[#EFF8FD] cursor-pointer">
                {reqImagePreview ? (
                  <img
                    src={reqImagePreview}
                    alt="Preview"
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <ImagePlus className="w-6 h-6 text-[#22A8E3] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#091322] truncate">
                    {reqImageFile
                      ? reqImageFile.name
                      : "Upload a sample image of what you want"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Helps sellers match the exact item
                  </p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setReqImageFile(f);
                    setReqImagePreview(f ? URL.createObjectURL(f) : null);
                  }}
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={posting}
              className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {posting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Publishing Request...
                </>
              ) : (
                "Publish Buyer Request Live"
              )}
            </button>
          </form>
        </div>
      )}

      {/* SELLER SUBMIT OFFER MODAL */}
      {offerModalReq && myApprovedVendor && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !submittingOffer && setOfferModalReq(null)}
          />
          <form
            onSubmit={handleSubmitOffer}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#091322]">
                  Send Competing Seller Offer
                </h3>
                <p className="text-[11px] text-[#0E89C2] font-bold">
                  From {myApprovedVendor.storeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submittingOffer && setOfferModalReq(null)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 p-3 text-xs">
              <p className="font-extrabold text-[#091322]">
                {offerModalReq.title}
              </p>
              <p className="text-slate-500 mt-0.5">
                Buyer Budget:{" "}
                <strong>{formatLKR(offerModalReq.budgetMax)}</strong> •{" "}
                {offerModalReq.district}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Your Offer Price (LKR) *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  value={offerPrice}
                  onChange={(e) => setOfferPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Delivery ETA *
                </label>
                <input
                  required
                  value={offerEta}
                  onChange={(e) => setOfferEta(e.target.value)}
                  placeholder="Same Day / 1–2 Days"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-semibold"
                />
              </div>
            </div>

            {myVendorProducts.length > 0 && (
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Attach Your Product Listing (Optional)
                </label>
                <select
                  value={offerProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setOfferProductId(pid);
                    const p = myVendorProducts.find((x) => x.id === pid);
                    if (p) setOfferPrice(String(p.price));
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-semibold"
                >
                  <option value="">-- Custom Offer (No Catalog Link) --</option>
                  {myVendorProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({formatLKR(p.price)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Pitch / Details for Buyer *
              </label>
              <textarea
                required
                rows={3}
                value={offerMsg}
                onChange={(e) => setOfferMsg(e.target.value)}
                placeholder="Mention warranty, stock availability, free delivery, or special discount..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={submittingOffer}
              className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {submittingOffer
                ? "Submitting Offer..."
                : "Send Live Offer to Buyer"}
            </button>
          </form>
        </div>
      )}
    </StoreShell>
  );
}
