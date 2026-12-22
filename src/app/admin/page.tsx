"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Database,
  ExternalLink,
  History,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  MessageSquare,
  Package,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Store,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { LiveChatPanel } from "@/components/chat/LiveChatPanel";
import { AdminOverviewDashboard } from "@/components/dashboard/AdminOverviewDashboard";
import { AdminFinanceConsole } from "@/components/finance/AdminFinanceConsole";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Pagination } from "@/components/ui/Pagination";
import { ReturnStatusChain } from "@/components/ui/ReturnStatusChain";
import { useMarketplace } from "@/context/MarketplaceContext";
import { LiveStageMode } from "@/types/marketplace";
import { createClient } from "@/lib/supabase/client";
import { cn, formatLKR } from "@/lib/utils";

type AdminTab =
  | "overview"
  | "vendors"
  | "products"
  | "orders"
  | "returns"
  | "complaints"
  | "audit"
  | "payouts"
  | "cms";

export default function AdminPanelPage() {
  const supabase = useMemo(() => createClient(), []);
  const {
    authLoading,
    currentUser,
    settings,
    shippingZones,
    updateShippingZone,
    vendors,
    products,
    orders,
    payouts,
    returnRequests,
    auditLogs,
    refreshAuditLogs,
    getVendorById,
    refreshData,
    updateVendorStatus,
    adminRenameVendor,
    updateVendorCommission,
    moderateProduct,
    deleteProduct,
    toggleProductFlashDeal,
    toggleProductStageSpotlight,
    verifyOrderPayment,
    sellerCancelOrderItem,
    updateReturnStatus,
    processReturnRefund,
    inspectReturnedStock,
    adminUnreadCount,
    startAdminVendorChat,
    updatePlatformSettings,
  } = useMarketplace();

  // Mandatory Admin Password Re-Verification Gate (in-memory only — NEVER persisted!)
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [gatePassword, setGatePassword] = useState("");
  const [gateError, setGateError] = useState("");
  const [gateChecking, setGateChecking] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [activeAdminChatId, setActiveAdminChatId] = useState<string | null>(
    null
  );
  const [vendorsPage, setVendorsPage] = useState(1);
  const [renamingVendorId, setRenamingVendorId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [productsPage, setProductsPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderVendorFilter, setOrderVendorFilter] = useState("all");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [auditPage, setAuditPage] = useState(1);
  const [auditFilter, setAuditFilter] = useState<
    "all" | "cancellations" | "returns" | "payments"
  >("all");
  const [auditSearch, setAuditSearch] = useState("");
  const PAGE_SIZE = 8;

  // Admin Return Refund Modal (100% Customer Refund + 50% Commission Retention)
  const [refundModal, setRefundModal] = useState<{
    returnId: string;
    orderNumber: string;
    productTitle: string;
    vendorName: string;
    amount: number;
    normalCommRate: number;
  } | null>(null);
  const [refundRef, setRefundRef] = useState("");
  const [refundRetainRate, setRefundRetainRate] = useState("5");
  const [refundBusy, setRefundBusy] = useState(false);

  // Admin Force-Cancel Modal State
  const [forceCancelModal, setForceCancelModal] = useState<{
    orderId: string;
    orderNumber: string;
    itemId: string;
    productTitle: string;
    vendorName: string;
    currentStatus: string;
  } | null>(null);
  const [forceCancelReason, setForceCancelReason] = useState("");
  const [forceCancelling, setForceCancelling] = useState(false);

  // Admin Reject Bank Slip Modal State (Auto-cancels order + restores stock + emails buyer)
  const [rejectSlipModal, setRejectSlipModal] = useState<{
    orderId: string;
    orderNumber: string;
    customerName: string;
    total: number;
    bankSlipUrl?: string | null;
  } | null>(null);
  const [rejectSlipReason, setRejectSlipReason] = useState("");
  const [rejectingSlip, setRejectingSlip] = useState(false);

  // Reset admin lock if account changes
  useEffect(() => {
    setAdminUnlocked(false);
    setGatePassword("");
    setGateError("");
  }, [currentUser?.id]);

  // CMS Local Form State
  const [announcement, setAnnouncement] = useState(settings.announcementText);
  const [freeThreshold, setFreeThreshold] = useState(
    String(settings.freeShippingThreshold)
  );
  const [freeShipEnabled, setFreeShipEnabled] = useState(
    Boolean(settings.freeShippingEnabled ?? false)
  );
  const [extraKgFee, setExtraKgFee] = useState(
    String(settings.extraKgFee ?? 150)
  );
  const [defaultComm, setDefaultComm] = useState(
    String(settings.defaultCommissionRate)
  );
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [zoneBaseDraft, setZoneBaseDraft] = useState("");
  const [zoneExtraDraft, setZoneExtraDraft] = useState("");
  const [zoneEtaDraft, setZoneEtaDraft] = useState("");
  const [hero1, setHero1] = useState(settings.heroTitleLine1);
  const [hero2, setHero2] = useState(settings.heroTitleLine2);
  const [heroSub, setHeroSub] = useState(settings.heroSubtitle);
  const [stageMode, setStageMode] = useState<LiveStageMode>(
    settings.stageDefaultMode || "spotlight"
  );
  const [escrowDays, setEscrowDays] = useState(
    String(settings.escrowHoldDays ?? 7)
  );
  const [returnCommShare, setReturnCommShare] = useState(
    String(settings.returnCommissionShare ?? 50)
  );

  useEffect(() => {
    setAnnouncement(settings.announcementText);
    setFreeThreshold(String(settings.freeShippingThreshold));
    setFreeShipEnabled(Boolean(settings.freeShippingEnabled ?? false));
    setExtraKgFee(String(settings.extraKgFee ?? 150));
    setDefaultComm(String(settings.defaultCommissionRate));
    setHero1(settings.heroTitleLine1);
    setHero2(settings.heroTitleLine2);
    setHeroSub(settings.heroSubtitle);
    setStageMode(settings.stageDefaultMode || "spotlight");
    setEscrowDays(String(settings.escrowHoldDays ?? 7));
    setReturnCommShare(String(settings.returnCommissionShare ?? 50));
  }, [settings]);

  const pendingVendors = vendors.filter((v) => v.status === "pending");
  const pendingProducts = products.filter((p) => p.status === "pending");
  const pendingPayouts = payouts.filter((p) => p.status !== "paid");
  const pendingReturns = returnRequests.filter((r) => r.status === "pending");
  const awaitingBankOrders = orders.filter(
    (o) =>
      o.paymentMethod === "bank_transfer" &&
      o.paymentStatus === "awaiting_verification" &&
      o.items.some((i) => i.status !== "cancelled")
  );
  const pendingCodOrdersCount = orders.filter(
    (o) =>
      o.paymentMethod === "cod" &&
      o.paymentStatus !== "paid" &&
      o.items.some((i) => i.status !== "cancelled")
  ).length;
  const financeActionCount =
    pendingPayouts.length + awaitingBankOrders.length + pendingCodOrdersCount;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (
        orderVendorFilter !== "all" &&
        !o.items.some((i) => i.vendorId === orderVendorFilter)
      ) {
        return false;
      }
      if (
        orderStatusFilter !== "all" &&
        !o.items.some((i) => i.status === orderStatusFilter)
      ) {
        return false;
      }
      if (q) {
        const matchesOrder =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          o.items.some((i) => i.productTitle.toLowerCase().includes(q));
        if (!matchesOrder) return false;
      }
      return true;
    });
  }, [orders, orderSearch, orderVendorFilter, orderStatusFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (
        auditFilter === "cancellations" &&
        !log.action.includes("cancel")
      ) {
        return false;
      }
      if (auditFilter === "returns" && !log.action.includes("return")) {
        return false;
      }
      if (auditFilter === "payments" && !log.action.includes("payment")) {
        return false;
      }
      if (q) {
        const hay =
          `${log.orderNumber || ""} ${log.actorName} ${log.actorEmail} ${log.vendorName || ""} ${log.summary} ${log.reason || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, auditFilter, auditSearch]);

  const handleVerifyAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.email || !gatePassword || gateChecking) return;
    setGateChecking(true);
    setGateError("");
    const { error } = await supabase.auth.signInWithPassword({
      email: currentUser.email,
      password: gatePassword,
    });
    setGateChecking(false);
    if (error) {
      setGateError("Invalid administrator password. Access denied.");
      return;
    }
    setGatePassword("");
    setAdminUnlocked(true);
    void refreshAuditLogs();
  };

  const handleSaveCMS = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePlatformSettings({
      announcementText: announcement,
      freeShippingThreshold: Number(freeThreshold) || 5000,
      freeShippingEnabled: freeShipEnabled,
      extraKgFee: Math.max(0, Number(extraKgFee) || 150),
      defaultCommissionRate: Number(defaultComm) || 8,
      heroTitleLine1: hero1,
      heroTitleLine2: hero2,
      heroSubtitle: heroSub,
      stageDefaultMode: stageMode,
      escrowHoldDays: Math.max(1, Math.min(30, Number(escrowDays) || 7)),
      returnCommissionShare: Math.max(
        0,
        Math.min(100, Number(returnCommShare) || 50)
      ),
    });
  };

  // ================= REAL SUPER ADMIN GUARD =================
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#22A8E3] animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <ShodepsoLogo size="md" className="mx-auto" />
          <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            Super Admin Sign-In Required
          </h1>
          <p className="text-xs text-slate-500">
            Sign in with your Supabase Admin account to manage vendors, products,
            orders, payouts, and storefront CMS.
          </p>
          <Link
            href="/auth"
            className="inline-block px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (currentUser.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <ShodepsoLogo size="md" className="mx-auto" />
          <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            Access Restricted
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            This portal is restricted to authorized SHODEPSO administrators only.
            If you have an administrator account, please sign in with those credentials.
          </p>
          <div className="flex justify-center gap-2.5 pt-2">
            <Link
              href="/"
              className="px-6 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Back to Storefront
            </Link>
            <Link
              href="/auth"
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#091322] text-xs font-bold"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Mandatory Re-Authentication Gate — blocks entering Admin Console without password!
  if (!adminUnlocked) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <form
          onSubmit={handleVerifyAdminPassword}
          className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/30 p-8 shadow-2xl space-y-5"
        >
          <div className="text-center space-y-3">
            <ShodepsoLogo size="md" className="mx-auto" />
            <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto shadow-lg shadow-[#091322]/20">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#091322]">
              Admin Security Verification
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Re-enter your Super Admin password to unlock the SHODEPSO Command
              Console.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 px-4 py-3 text-xs">
            <p className="text-[10px] font-bold uppercase text-slate-400">
              Verified Admin Account
            </p>
            <p className="font-extrabold text-[#091322] mt-0.5 truncate">
              {currentUser.name} ({currentUser.email})
            </p>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1.5">
              Administrator Password
            </label>
            <input
              type="password"
              required
              autoFocus
              value={gatePassword}
              onChange={(e) => setGatePassword(e.target.value)}
              placeholder="Enter your password to unlock..."
              className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-4 py-3 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
            />
            {gateError && (
              <p className="text-xs font-bold text-rose-600 mt-1.5">
                {gateError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={gateChecking || !gatePassword}
            className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 cursor-pointer disabled:opacity-60"
          >
            {gateChecking ? "Verifying Credentials..." : "Unlock Admin Console"}
          </button>

          <div className="text-center pt-1">
            <Link
              href="/"
              className="text-xs font-bold text-slate-500 hover:text-[#0E89C2]"
            >
              ← Return to Storefront
            </Link>
          </div>
        </form>
      </div>
    );
  }

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Platform Overview", icon: LayoutDashboard },
    {
      id: "vendors",
      label: "Vendors & KYC",
      icon: Users,
      badge: pendingVendors.length,
    },
    {
      id: "products",
      label: "Product Moderation",
      icon: Package,
      badge: pendingProducts.length,
    },
    {
      id: "orders",
      label: "Orders & Payments",
      icon: ShoppingBag,
      badge: awaitingBankOrders.length,
    },
    {
      id: "returns",
      label: "Returns & Refunds",
      icon: RotateCcw,
      badge: pendingReturns.length,
    },
    {
      id: "complaints",
      label: "Complaints & Chat",
      icon: ShieldAlert,
      badge: adminUnreadCount,
    },
    {
      id: "audit",
      label: "Audit Log",
      icon: History,
      badge: auditLogs.length > 0 ? auditLogs.length : undefined,
    },
    {
      id: "payouts",
      label: "Finance & Payouts",
      icon: Wallet,
      badge: financeActionCount,
    },
    { id: "cms", label: "Storefront CMS", icon: Sliders },
  ];

  return (
    <div className="min-h-screen bg-[#F4FAFE] flex flex-col lg:flex-row">
      {/* Sidebar (Compact Top Bar + Horizontal Pills on Mobile) */}
      <aside className="w-full lg:w-72 bg-[#091322] text-white flex flex-col justify-between shrink-0 border-b lg:border-b-0 lg:border-r border-[#22A8E3]/25">
        <div>
          <div className="px-4 py-3.5 lg:p-6 border-b border-white/10 flex items-center justify-between lg:block gap-2">
            <Link href="/">
              <ShodepsoLogo variant="dark" size="sm" />
            </Link>
            <div className="lg:mt-4 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22A8E3]/20 text-[#38BDF8] text-[10px] font-extrabold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" /> Super Admin
              </span>
              <button
                type="button"
                onClick={() => setAdminUnlocked(false)}
                className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-extrabold cursor-pointer"
              >
                <Lock className="w-3 h-3" /> Lock
              </button>
              <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
                <Database className="w-3 h-3" />
                Live DB + R2
              </span>
            </div>
          </div>

          <nav className="p-2.5 lg:p-3 flex lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "shrink-0 lg:w-full flex items-center justify-between gap-2 px-3.5 py-2.5 lg:px-4 lg:py-3 rounded-xl lg:rounded-2xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                    active
                      ? "shodepso-cyan-gradient text-white shadow-lg shadow-[#22A8E3]/25"
                      : "text-slate-300 bg-white/5 lg:bg-transparent hover:bg-white/10 hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-2 lg:gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-extrabold",
                        active
                          ? "bg-white/25 text-white"
                          : "bg-amber-400/20 text-amber-300"
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => setAdminUnlocked(false)}
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-xs font-bold text-rose-300 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Lock Admin Console
            </span>
          </button>
          <Link
            href="/"
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            <span>Live Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-5 sm:p-8 overflow-y-auto overflow-x-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <h1 className="text-2xl font-extrabold text-[#091322]">
              SHODEPSO Command Console
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              100% Live Supabase PostgreSQL • Cloudflare R2 Storage
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#22A8E3] text-xs font-bold text-[#091322] cursor-pointer w-fit"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#22A8E3]" /> Sync Live Data
          </button>
        </div>

        {/* 1. EXECUTIVE LIVE PLATFORM OVERVIEW */}
        {activeTab === "overview" && (
          <AdminOverviewDashboard onNavigate={(tab) => setActiveTab(tab)} />
        )}

        {/* 2. VENDORS */}
        {activeTab === "vendors" && (
          <div className="space-y-6">
            <div className="rounded-3xl bg-white border border-[#22A8E3]/30 p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-[#091322] mb-4">
                Pending Seller KYC Applications ({pendingVendors.length})
              </h2>
              {pendingVendors.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No pending seller applications right now.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pendingVendors.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-slate-200 bg-[#F9FCFE] p-4 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-extrabold text-[#091322]">
                            {v.storeName}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold uppercase">
                            Pending
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Owner: <strong>{v.ownerName}</strong> • {v.city} •{" "}
                          {v.email}
                        </p>
                        <p className="text-xs text-slate-600 mt-2">
                          {v.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateVendorStatus(v.id, "approved", true)}
                          className="flex-1 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVendorStatus(v.id, "suspended", false)}
                          className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-base font-extrabold text-[#091322]">
                  All Registered Vendors ({vendors.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">Store</th>
                      <th className="px-4 py-3.5">City</th>
                      <th className="px-4 py-3.5">Commission %</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vendors
                      .slice((vendorsPage - 1) * PAGE_SIZE, vendorsPage * PAGE_SIZE)
                      .map((v) => (
                      <tr key={v.id} className="hover:bg-[#F9FCFE]">
                        <td className="px-6 py-3.5 font-extrabold text-[#091322]">
                          {renamingVendorId === v.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                className="rounded-lg border border-[#22A8E3] bg-[#F7FBFE] px-2.5 py-1 text-xs font-bold text-[#091322] w-44 focus:outline-none"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await adminRenameVendor(
                                    v.id,
                                    renameDraft
                                  );
                                  if (ok) setRenamingVendorId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg shodepso-cyan-gradient text-white text-[11px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingVendorId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              {v.logoUrl ? (
                                <img
                                  src={v.logoUrl}
                                  alt={v.storeName}
                                  className="w-8 h-8 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-xl bg-[#091322] text-[#38BDF8] flex items-center justify-center text-[10px] font-extrabold shrink-0">
                                  {v.accentInitials}
                                </div>
                              )}
                              <span className="inline-flex items-center gap-1.5">
                                {v.storeName}
                                {v.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                                )}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{v.city}</td>
                        <td className="px-4 py-3.5">
                          <CustomSelect
                            value={String(v.commissionRate)}
                            onChange={(val) =>
                              updateVendorCommission(v.id, Number(val))
                            }
                            size="sm"
                            className="w-24"
                            options={[5, 6, 7, 8, 10, 12, 15].map((rate) => ({
                              value: String(rate),
                              label: `${rate}%`,
                            }))}
                          />
                        </td>
                        <td className="px-4 py-3.5 uppercase text-[10px] font-extrabold">
                          {v.status}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                const convId = await startAdminVendorChat({
                                  vendorId: v.id,
                                  vendorName: v.storeName,
                                  subject: `Official Message from SHODEPSO Admin`,
                                  initiatedBy: "admin",
                                });
                                if (convId) {
                                  setActiveAdminChatId(convId);
                                  setActiveTab("complaints");
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-[11px] font-bold transition-colors cursor-pointer"
                              title="Direct message this Seller Store"
                            >
                              <MessageSquare className="w-3 h-3" /> Message
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingVendorId(v.id);
                                setRenameDraft(v.storeName);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EFF8FD] hover:bg-[#22A8E3] text-[#0E89C2] hover:text-white text-[11px] font-bold transition-colors cursor-pointer"
                              title="Admin-only Store Rename"
                            >
                              <Pencil className="w-3 h-3" /> Rename
                            </button>
                            {v.status === "approved" ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateVendorStatus(v.id, "suspended", false)
                                }
                                className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  updateVendorStatus(v.id, "approved", true)
                                }
                                className="px-3 py-1.5 rounded-xl bg-[#091322] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <Pagination
              currentPage={vendorsPage}
              totalItems={vendors.length}
              pageSize={PAGE_SIZE}
              onPageChange={setVendorsPage}
              itemLabel="vendors"
            />
          </div>
        )}

        {/* 3. PRODUCTS */}
        {activeTab === "products" && (
          <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-[#091322]">
                Catalog Moderation ({products.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Vendor</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Spotlight / Flash</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products
                    .slice((productsPage - 1) * PAGE_SIZE, productsPage * PAGE_SIZE)
                    .map((p) => {
                    const vendor = getVendorById(p.vendorId);
                    return (
                      <tr key={p.id} className="hover:bg-[#F9FCFE]">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.images[0]}
                              alt={p.title}
                              className="w-10 h-10 rounded-xl object-cover shrink-0"
                            />
                            <span className="font-bold text-[#091322] line-clamp-1 max-w-xs">
                              {p.title}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {vendor?.storeName}
                        </td>
                        <td className="px-4 py-3.5 font-extrabold tabular-nums">
                          {formatLKR(p.price)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleProductStageSpotlight(p.id)}
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer",
                                p.isStageSpotlight
                                  ? "bg-[#091322] text-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                                  : "bg-slate-100 text-slate-500 hover:bg-[#EFF8FD] hover:text-[#0E89C2]"
                              )}
                              title="Pin to Homepage Interactive Live Stage Spotlight"
                            >
                              <Sparkles className="w-3 h-3" />
                              {p.isStageSpotlight ? "Live Stage ★" : "Pin Stage"}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleProductFlashDeal(p.id)}
                              className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer",
                                p.isFlashDeal
                                  ? "bg-[#22A8E3] text-white"
                                  : "bg-slate-100 text-slate-500"
                              )}
                            >
                              <Zap className="w-3 h-3" />
                              {p.isFlashDeal ? "Live Flash" : "Flash"}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 uppercase text-[10px] font-extrabold">
                          {p.status}
                        </td>
                        <td className="px-6 py-3.5 text-right space-x-2">
                          {p.status !== "active" && (
                            <button
                              type="button"
                              onClick={() => moderateProduct(p.id, "active")}
                              className="px-3 py-1.5 rounded-xl shodepso-cyan-gradient text-white text-[11px] font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                          {p.status !== "rejected" && (
                            <button
                              type="button"
                              onClick={() => moderateProduct(p.id, "rejected")}
                              className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-[11px] font-bold cursor-pointer"
                            >
                              Hide
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Permanently delete "${p.title}" from Supabase & Cloudflare R2?`
                                )
                              ) {
                                void deleteProduct(p.id);
                              }
                            }}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 align-middle cursor-pointer"
                            title="Delete from Supabase & R2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination
            currentPage={productsPage}
            totalItems={products.length}
            pageSize={PAGE_SIZE}
            onPageChange={setProductsPage}
            itemLabel="products"
          />
          </div>
        )}

        {/* 4. FULL ALL-VENDOR ORDERS, ITEM STATUS & ADMIN FORCE-CANCEL */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#091322]">
                  All Marketplace Orders &amp; Admin Override Control (
                  {filteredOrders.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Full access to every store&apos;s order items, statuses,
                  cancellations &amp; force-cancel authority for disputes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={orderSearch}
                    onChange={(e) => {
                      setOrderSearch(e.target.value);
                      setOrdersPage(1);
                    }}
                    placeholder="Order #, buyer, product..."
                    className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3] w-48"
                  />
                </div>
                <CustomSelect
                  value={orderVendorFilter}
                  onChange={(val) => {
                    setOrderVendorFilter(val);
                    setOrdersPage(1);
                  }}
                  variant="white"
                  size="sm"
                  className="min-w-[140px]"
                  options={[
                    { value: "all", label: "All Stores" },
                    ...vendors.map((v) => ({
                      value: v.id,
                      label: v.storeName,
                    })),
                  ]}
                />
                <CustomSelect
                  value={orderStatusFilter}
                  onChange={(val) => {
                    setOrderStatusFilter(val);
                    setOrdersPage(1);
                  }}
                  variant="white"
                  size="sm"
                  align="right"
                  className="min-w-[135px]"
                  options={[
                    { value: "all", label: "All Statuses" },
                    { value: "pending", label: "Pending" },
                    { value: "confirmed", label: "Confirmed" },
                    { value: "packed", label: "Packed" },
                    { value: "shipped", label: "Shipped" },
                    { value: "delivered", label: "Delivered" },
                    { value: "cancelled", label: "Cancelled" },
                  ]}
                />
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-xs text-slate-500">
                No matching orders found.
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredOrders
                  .slice((ordersPage - 1) * 10, ordersPage * 10)
                  .map((order) => {
                    const allItemsCancelled =
                      order.items.length > 0 &&
                      order.items.every((i) => i.status === "cancelled");

                    return (
                      <div
                        key={order.id}
                        className={cn(
                          "rounded-2xl bg-white border shadow-xs overflow-hidden transition-colors",
                          allItemsCancelled
                            ? "border-rose-200/75"
                            : "border-slate-200/85 hover:border-[#22A8E3]/45"
                        )}
                      >
                        {/* Compact Single-Strip Order Header */}
                        <div
                          className={cn(
                            "px-4 py-2.5 border-b flex flex-col md:flex-row md:items-center justify-between gap-2",
                            allItemsCancelled
                              ? "bg-rose-50/45 border-rose-100"
                              : "bg-[#F8FCFF] border-slate-100"
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0 text-xs">
                            <span className="font-extrabold text-[#091322]">
                              {order.orderNumber}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {String(order.createdAt).slice(0, 10)}
                            </span>
                            <span className="text-[11px] text-slate-600 truncate">
                              <strong>{order.customerName}</strong> •{" "}
                              {order.customerPhone} •{" "}
                              {order.shippingAddress.district}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold uppercase">
                              {order.paymentMethod.replace("_", " ")}
                            </span>
                            <span className="text-xs font-extrabold text-[#091322] tabular-nums">
                              {formatLKR(order.total)}
                            </span>
                            {order.bankSlipUrl && (
                              <a
                                href={order.bankSlipUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-[#0E89C2] font-bold hover:underline"
                              >
                                Bank Slip <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {allItemsCancelled ? (
                              <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold uppercase">
                                {order.paymentStatus === "rejected"
                                  ? "Slip Rejected • Cancelled"
                                  : "Cancelled • No Payment"}
                              </span>
                            ) : (
                              <>
                                <span
                                  className={cn(
                                    "px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                    order.paymentStatus === "paid"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : order.paymentStatus === "rejected"
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-amber-50 text-amber-800"
                                  )}
                                >
                                  {order.paymentStatus.replace("_", " ")}
                                </span>
                                {order.paymentStatus !== "paid" && (
                                  <button
                                    type="button"
                                    onClick={() => verifyOrderPayment(order.id)}
                                    className="px-3 py-1 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[11px] font-extrabold cursor-pointer transition-colors"
                                  >
                                    {order.paymentMethod === "cod"
                                      ? "Mark COD Collected"
                                      : "Verify & Mark Paid"}
                                  </button>
                                )}
                                {order.paymentMethod === "bank_transfer" &&
                                  order.paymentStatus !== "paid" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRejectSlipModal({
                                          orderId: order.id,
                                          orderNumber: order.orderNumber,
                                          customerName: order.customerName,
                                          total: order.total,
                                          bankSlipUrl: order.bankSlipUrl,
                                        });
                                        setRejectSlipReason("");
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[11px] font-extrabold cursor-pointer transition-colors"
                                    >
                                      <XCircle className="w-3 h-3" />
                                      Reject Slip
                                    </button>
                                  )}
                              </>
                            )}
                          </div>
                        </div>

                        {/* Compact Item Rows */}
                        <div className="divide-y divide-slate-100">
                          {order.items.map((item) => {
                            const itemVendor = getVendorById(item.vendorId);
                            const isCancelled = item.status === "cancelled";
                            const isDelivered = item.status === "delivered";
                            const itemReturn = returnRequests.find(
                              (r) =>
                                r.orderItemId === item.id &&
                                r.requestType === "return"
                            );

                            return (
                              <div
                                key={item.id}
                                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  <img
                                    src={item.productImage}
                                    alt={item.productTitle}
                                    className="w-10 h-10 rounded-xl object-cover bg-[#F4FAFE] border border-slate-100 shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                      <p className="text-xs font-extrabold text-[#091322] truncate max-w-md">
                                        {item.productTitle}
                                      </p>
                                      {itemReturn && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setActiveTab("returns")
                                          }
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[9px] font-extrabold cursor-pointer"
                                        >
                                          <RotateCcw className="w-2.5 h-2.5" />
                                          Return:{" "}
                                          {itemReturn.status.toUpperCase()}
                                        </button>
                                      )}
                                      {isCancelled && (
                                        <span className="text-[10px] font-extrabold text-rose-600">
                                          • Cancelled by{" "}
                                          {(
                                            item.cancelledByRole || "user"
                                          ).toUpperCase()}
                                          {item.cancelledByName
                                            ? ` (${item.cancelledByName})`
                                            : ""}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                      <span className="inline-flex items-center gap-1 font-bold text-[#0E89C2]">
                                        <Store className="w-3 h-3" />
                                        {itemVendor?.storeName || "Store"}
                                      </span>
                                      <span>•</span>
                                      <span>
                                        {item.variantLabel} × {item.quantity}
                                      </span>
                                      <span>•</span>
                                      <strong className="text-[#091322] tabular-nums">
                                        {formatLKR(
                                          item.unitPrice * item.quantity
                                        )}
                                      </strong>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={cn(
                                      "px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                      isCancelled
                                        ? "bg-rose-50 text-rose-700"
                                        : isDelivered
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-[#EFF8FD] text-[#0E89C2]"
                                    )}
                                  >
                                    {item.status}
                                  </span>

                                  {!isCancelled && !isDelivered && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setForceCancelModal({
                                          orderId: order.id,
                                          orderNumber: order.orderNumber,
                                        itemId: item.id,
                                        productTitle: item.productTitle,
                                        vendorName:
                                          itemVendor?.storeName || "Store",
                                        currentStatus: item.status,
                                      });
                                      setForceCancelReason("");
                                    }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-extrabold cursor-pointer"
                                      title="Admin Override: Cancel even after seller confirmed"
                                    >
                                      <XCircle className="w-3 h-3" />
                                      Force Cancel
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                <div className="pt-2">
                  <Pagination
                    currentPage={ordersPage}
                    totalItems={filteredOrders.length}
                    pageSize={10}
                    onPageChange={setOrdersPage}
                    itemLabel="orders"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4B. RETURNS & CANCELLATIONS MANAGEMENT */}
        {activeTab === "returns" && (
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-[#091322]">
                Customer Returns &amp; Cancellations ({returnRequests.length})
              </h2>
            </div>
            {returnRequests.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No returns or cancellation requests yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {returnRequests.map((rr) => {
                  const rrVendor = getVendorById(rr.vendorId);
                  return (
                  <div
                    key={rr.id}
                    className="p-5 space-y-3 hover:bg-[#F9FCFE]"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[#0E89C2]">
                            {rr.orderNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#091322] text-[10px] font-extrabold uppercase">
                            {rr.requestType}
                          </span>
                          {rrVendor && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                              <Store className="w-3 h-3 text-[#22A8E3]" />
                              {rrVendor.storeName}
                            </span>
                          )}
                          {rr.actorRole && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold uppercase">
                              By {rr.actorRole}: {rr.actorName || ""}
                            </span>
                          )}
                          <span className="text-xs font-extrabold text-[#091322]">
                            {formatLKR(rr.amount)}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#091322] mt-1">
                          {rr.productTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          Reason: {rr.reason} • {rr.createdAt}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {rr.requestType === "return" && rr.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateReturnStatus(rr.id, "approved")}
                              className="px-3 py-1.5 rounded-xl shodepso-cyan-gradient text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => updateReturnStatus(rr.id, "rejected")}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {rr.requestType === "return" && rr.status === "approved" && (
                          <button
                            type="button"
                            onClick={() => {
                              const parentOrder = orders.find(
                                (o) => o.id === rr.orderId
                              );
                              const oi = parentOrder?.items.find(
                                (i) => i.id === rr.orderItemId
                              );
                              const normalRate =
                                oi?.commissionRate ??
                                rrVendor?.commissionRate ??
                                settings.defaultCommissionRate;
                              const share = settings.returnCommissionShare ?? 50;
                              const defaultRetain =
                                Math.round(((normalRate * share) / 100) * 100) /
                                100;
                              setRefundModal({
                                returnId: rr.id,
                                orderNumber: rr.orderNumber,
                                productTitle: rr.productTitle,
                                vendorName: rrVendor?.storeName || "Store",
                                amount: rr.amount,
                                normalCommRate: normalRate,
                              });
                              setRefundRetainRate(String(defaultRetain));
                              setRefundRef("");
                            }}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer shadow-xs"
                          >
                            Process Refund (Admin)
                          </button>
                        )}
                        {rr.requestType === "return" &&
                          rr.status === "refunded" && (
                            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold">
                              Refunded • SHODEPSO Retained{" "}
                              {rr.returnCommissionRate || 5}% (
                              {formatLKR(rr.returnCommissionAmount || 0)})
                              {rr.refundReference
                                ? ` • ${rr.refundReference}`
                                : ""}
                            </span>
                          )}
                      </div>
                    </div>

                    <ReturnStatusChain
                      status={rr.status}
                      requestType={rr.requestType}
                    />

                    {rr.requestType === "return" &&
                      (rr.status === "approved" || rr.status === "refunded") && (
                        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          {(rr.stockCondition || "pending") === "pending" ? (
                            <>
                              <span className="text-[11px] font-bold text-slate-500">
                                Stock Inspection Pending (Qty {rr.quantity || 1}):
                              </span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void inspectReturnedStock(rr.id, "good")
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
                                >
                                  Good Stock → Restock (+{rr.quantity || 1})
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void inspectReturnedStock(rr.id, "bad")
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                                >
                                  Bad / Damaged Stock
                                </button>
                              </div>
                            </>
                          ) : rr.stockCondition === "good" ? (
                            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
                              ✓ GOOD STOCK — +{rr.quantity || 1} Restocked Live
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-extrabold">
                              ✕ BAD / DAMAGED — Quarantined (Not Restocked)
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 4C. COMPLAINTS & LIVE SUPPORT CHAT */}
        {activeTab === "complaints" && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[#091322]">
                Customer Complaints &amp; Live Support Chat
              </h2>
              <p className="text-xs text-slate-500">
                Respond live to buyer complaints, resolve disputes, or inspect
                store conversations in real time.
              </p>
            </div>
            <LiveChatPanel
              mode="admin"
              initialConversationId={activeAdminChatId}
            />
          </div>
        )}

        {/* 4D. PERMANENT AUDIT LOG (WHO CANCELLED / APPROVED / OVERRODE) */}
        {activeTab === "audit" && (
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <History className="w-5 h-5 text-[#22A8E3]" />
                  Platform Governance &amp; Audit Log ({filteredAuditLogs.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Tamper-evident database trail tracking exactly who cancelled
                  orders, resolved returns, or verified payments.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={auditSearch}
                    onChange={(e) => {
                      setAuditSearch(e.target.value);
                      setAuditPage(1);
                    }}
                    placeholder="Order #, actor, store..."
                    className="rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs font-semibold w-48 focus:outline-none focus:border-[#22A8E3]"
                  />
                </div>
                <CustomSelect
                  value={auditFilter}
                  onChange={(val) => {
                    setAuditFilter(
                      val as "all" | "cancellations" | "returns" | "payments"
                    );
                    setAuditPage(1);
                  }}
                  variant="white"
                  size="sm"
                  align="right"
                  className="min-w-[155px]"
                  options={[
                    { value: "all", label: "All Events" },
                    { value: "cancellations", label: "Cancellations Only" },
                    { value: "returns", label: "Returns Only" },
                    { value: "payments", label: "Payments Only" },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => void refreshAuditLogs()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#EFF8FD] text-[#0E89C2] text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
              {filteredAuditLogs.length === 0 ? (
                <div className="p-12 text-center text-xs text-slate-500">
                  No audit events recorded yet. Cancellations, return approvals,
                  and payment verifications will appear here automatically.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredAuditLogs
                    .slice((auditPage - 1) * PAGE_SIZE, auditPage * PAGE_SIZE)
                    .map((log) => (
                      <div
                        key={log.id}
                        className="p-4 sm:p-5 flex flex-col md:flex-row md:items-start justify-between gap-3 hover:bg-[#F9FCFE]"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                log.actorRole === "admin"
                                  ? "bg-[#091322] text-[#38BDF8]"
                                  : log.actorRole === "vendor"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-[#EFF8FD] text-[#0E89C2]"
                              )}
                            >
                              {log.actorRole}
                            </span>
                            <span className="text-xs font-extrabold text-[#091322]">
                              {log.actorName}
                            </span>
                            {log.actorEmail && (
                              <span className="text-[11px] text-slate-400">
                                ({log.actorEmail})
                              </span>
                            )}
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase",
                                log.action.includes("cancel")
                                  ? "bg-rose-50 text-rose-700"
                                  : log.action.includes("return")
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              {log.action.replace(/_/g, " ")}
                            </span>
                            {log.orderNumber && (
                              <span className="text-[11px] font-extrabold text-[#0E89C2]">
                                {log.orderNumber}
                              </span>
                            )}
                            {log.vendorName && (
                              <span className="text-[11px] font-semibold text-slate-500">
                                • {log.vendorName}
                              </span>
                            )}
                          </div>

                          <p className="text-xs font-bold text-[#091322]">
                            {log.summary}
                          </p>
                          {log.reason && (
                            <p className="text-[11px] text-slate-600 bg-[#F7FBFE] border border-slate-100 rounded-lg px-2.5 py-1 inline-block">
                              <strong>Reason:</strong> {log.reason}
                            </p>
                          )}
                        </div>

                        <span className="text-[11px] font-semibold text-slate-400 shrink-0 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString("en-LK", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <Pagination
              currentPage={auditPage}
              totalItems={filteredAuditLogs.length}
              pageSize={PAGE_SIZE}
              onPageChange={setAuditPage}
              itemLabel="events"
            />
          </div>
        )}

        {/* 5. ADVANCED FINANCE, PAYMENT APPROVALS, ESCROW & PAYOUTS */}
        {activeTab === "payouts" && <AdminFinanceConsole />}

        {/* 6. LIVE STOREFRONT CMS */}
        {activeTab === "cms" && (
          <form
            onSubmit={handleSaveCMS}
            className="max-w-2xl rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#22A8E3]" />
              <div>
                <h2 className="text-base font-extrabold text-[#091322]">
                  Live Storefront CMS (Saved in Supabase)
                </h2>
                <p className="text-xs text-slate-500">
                  Changes update shodepso.com for all visitors immediately
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Announcement Bar
              </label>
              <input
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Free Shipping Promo Threshold (LKR)
                </label>
                <input
                  type="number"
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
                <label className="mt-2 inline-flex items-center gap-2 text-[11px] font-bold text-[#091322] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={freeShipEnabled}
                    onChange={(e) => setFreeShipEnabled(e.target.checked)}
                    className="accent-[#22A8E3] w-4 h-4"
                  />
                  Enable Platform Auto-Free Shipping over threshold
                </label>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Default Extra Weight Fee (LKR / kg)
                </label>
                <input
                  type="number"
                  min={0}
                  value={extraKgFee}
                  onChange={(e) => setExtraKgFee(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Applied for each additional 1 kg above 1 kg base parcel
                </p>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Default Commission (%)
                </label>
                <input
                  type="number"
                  value={defaultComm}
                  onChange={(e) => setDefaultComm(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Hero Line 1
                </label>
                <input
                  value={hero1}
                  onChange={(e) => setHero1(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Hero Line 2 (Cyan)
                </label>
                <input
                  value={hero2}
                  onChange={(e) => setHero2(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Hero Subtitle
              </label>
              <textarea
                rows={2}
                value={heroSub}
                onChange={(e) => setHeroSub(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Default Interactive Live Stage Mode (Homepage)
              </label>
              <CustomSelect
                value={stageMode}
                onChange={(val) => setStageMode(val as LiveStageMode)}
                className="w-full"
                options={[
                  {
                    value: "spotlight",
                    label: "★ Admin Spotlight / Sponsored Picks",
                    sublabel: "Pin products in Product Moderation",
                  },
                  {
                    value: "flash",
                    label: "🔥 Top Discounts & Flash Deals",
                    sublabel: "Highest % OFF first",
                  },
                  {
                    value: "bestsellers",
                    label: "🏆 Best Sellers & Top Rated",
                    sublabel: "Most Sold + Highest Rating",
                  },
                  {
                    value: "newest",
                    label: "⚡ New Arrivals",
                    sublabel: "Latest Published Products",
                  },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Escrow Hold Period After Delivery (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={escrowDays}
                  onChange={(e) => setEscrowDays(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Default: 7 days (seller payout unlocks after return window)
                </p>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Return Commission Retention Share (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={returnCommShare}
                  onChange={(e) => setReturnCommShare(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Default: 50% of normal commission (e.g. 10% → 5% retained on return)
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 cursor-pointer"
            >
              Save Changes to Supabase
            </button>
          </form>
        )}

        {/* LIVE 25 SRI LANKA DISTRICTS SHIPPING RATES MANAGER (Inside CMS tab) */}
        {activeTab === "cms" && (
          <div className="mt-6 rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-[#091322]">
                Islandwide District Shipping Rates ({shippingZones.length} Live
                Zones)
              </h2>
              <p className="text-xs text-slate-500">
                100% Live Supabase rates — First 1 kg uses Base Fee; each extra
                kg adds Extra/kg rate.
              </p>
            </div>
            {shippingZones.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Run <code>supabase/shipping_and_specs_migration.sql</code> in
                Supabase SQL Editor to seed all 25 Sri Lanka districts.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100 sticky top-0 z-10">
                    <tr>
                      <th className="px-5 py-3">District</th>
                      <th className="px-3 py-3">Zone</th>
                      <th className="px-3 py-3 text-right">Base (1 kg)</th>
                      <th className="px-3 py-3 text-right">Extra / kg</th>
                      <th className="px-3 py-3">ETA</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shippingZones.map((z) => {
                      const isEditing = editingZoneId === z.id;
                      return (
                        <tr key={z.id} className="hover:bg-[#F9FCFE]">
                          <td className="px-5 py-2.5 font-extrabold text-[#091322]">
                            {z.district}
                          </td>
                          <td className="px-3 py-2.5 text-slate-500">
                            {z.zoneGroup}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                value={zoneBaseDraft}
                                onChange={(e) =>
                                  setZoneBaseDraft(e.target.value)
                                }
                                className="w-20 rounded-lg border border-[#22A8E3] px-2 py-1 text-right text-xs font-bold"
                              />
                            ) : (
                              formatLKR(z.baseFee)
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold text-[#0E89C2] tabular-nums">
                            {isEditing ? (
                              <input
                                type="number"
                                value={zoneExtraDraft}
                                onChange={(e) =>
                                  setZoneExtraDraft(e.target.value)
                                }
                                className="w-20 rounded-lg border border-[#22A8E3] px-2 py-1 text-right text-xs font-bold"
                              />
                            ) : (
                              `+${formatLKR(z.extraPerKg)}`
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            {isEditing ? (
                              <input
                                value={zoneEtaDraft}
                                onChange={(e) =>
                                  setZoneEtaDraft(e.target.value)
                                }
                                className="w-28 rounded-lg border border-[#22A8E3] px-2 py-1 text-xs font-semibold"
                              />
                            ) : (
                              z.eta
                            )}
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            {isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const ok = await updateShippingZone(z.id, {
                                      baseFee: Math.max(
                                        0,
                                        Number(zoneBaseDraft) || 0
                                      ),
                                      extraPerKg: Math.max(
                                        0,
                                        Number(zoneExtraDraft) || 0
                                      ),
                                      eta: zoneEtaDraft,
                                    });
                                    if (ok) setEditingZoneId(null);
                                  }}
                                  className="px-2.5 py-1 rounded-lg shodepso-cyan-gradient text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingZoneId(null)}
                                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingZoneId(z.id);
                                  setZoneBaseDraft(String(z.baseFee));
                                  setZoneExtraDraft(String(z.extraPerKg));
                                  setZoneEtaDraft(z.eta);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF8FD] hover:bg-[#22A8E3] text-[#0E89C2] hover:text-white text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                <Pencil className="w-3 h-3" /> Edit
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ADMIN FORCE-CANCEL MODAL */}
        {forceCancelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !forceCancelling && setForceCancelModal(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (forceCancelling) return;
                setForceCancelling(true);
                const ok = await sellerCancelOrderItem(
                  forceCancelModal.orderId,
                  forceCancelModal.itemId,
                  forceCancelReason
                );
                setForceCancelling(false);
                if (ok) {
                  setForceCancelModal(null);
                  setForceCancelReason("");
                }
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-rose-200 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  Admin Force-Cancel Override
                </h3>
                <button
                  type="button"
                  onClick={() => !forceCancelling && setForceCancelModal(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 space-y-1">
                <p>
                  <strong>Order:</strong> {forceCancelModal.orderNumber} (
                  {forceCancelModal.vendorName})
                </p>
                <p>
                  <strong>Item:</strong> {forceCancelModal.productTitle}
                </p>
                <p>
                  <strong>Current Status:</strong>{" "}
                  <span className="uppercase font-extrabold">
                    {forceCancelModal.currentStatus}
                  </span>
                </p>
              </div>
              <p className="text-[11px] text-slate-500">
                This Admin override cancels the item immediately (even if
                already confirmed/packed/shipped), restores product stock, logs
                your identity in the permanent <strong>Audit Log</strong>, and
                emails the customer.
              </p>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Admin Audit Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={forceCancelReason}
                  onChange={(e) => setForceCancelReason(e.target.value)}
                  placeholder="e.g., Customer complaint resolved — seller failed to respond to emergency cancel request..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={forceCancelling}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {forceCancelling
                    ? "Force-Cancelling & Logging..."
                    : "Confirm Admin Force Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => setForceCancelModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ADMIN REJECT BANK SLIP MODAL (Auto-Cancels Order, Restores Stock & Emails Buyer) */}
        {rejectSlipModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !rejectingSlip && setRejectSlipModal(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (rejectingSlip || !rejectSlipReason.trim()) return;
                setRejectingSlip(true);
                const ok = await verifyOrderPayment(rejectSlipModal.orderId, {
                  decision: "reject",
                  rejectionReason: rejectSlipReason,
                });
                setRejectingSlip(false);
                if (ok) {
                  setRejectSlipModal(null);
                  setRejectSlipReason("");
                }
              }}
              className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-rose-200 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-rose-600" />
                  Reject Bank Slip &amp; Cancel Order
                </h3>
                <button
                  type="button"
                  onClick={() => !rejectingSlip && setRejectSlipModal(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs space-y-1 text-rose-950">
                <p>
                  <strong>Order:</strong> {rejectSlipModal.orderNumber} •{" "}
                  <strong>{rejectSlipModal.customerName}</strong>
                </p>
                <p>
                  <strong>Total:</strong> {formatLKR(rejectSlipModal.total)}
                </p>
                <p className="text-[11px] text-rose-700 pt-1">
                  Rejecting this slip will{" "}
                  <strong>automatically cancel all items</strong>,{" "}
                  <strong>restore product stock</strong>, log to Audit Log, and{" "}
                  <strong>email the customer</strong>.
                </p>
              </div>

              {rejectSlipModal.bankSlipUrl && (
                <div className="rounded-2xl border border-slate-200 bg-[#F7FBFE] p-2">
                  <img
                    src={rejectSlipModal.bankSlipUrl}
                    alt="Uploaded Bank Slip"
                    className="w-full max-h-44 object-contain rounded-xl bg-white"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1.5">
                  Quick Rejection Reasons
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Payment not received in SHODEPSO bank account",
                    "Transferred amount does not match order total",
                    "Invalid, edited, or unreadable bank slip",
                    "Duplicate receipt already used on another order",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRejectSlipReason(preset)}
                      className="px-2.5 py-1 rounded-lg bg-[#F7FBFE] hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-[10px] font-bold text-[#091322] cursor-pointer text-left"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Rejection Reason (Sent to Customer via Email) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectSlipReason}
                  onChange={(e) => setRejectSlipReason(e.target.value)}
                  placeholder="Enter exact reason why this bank transfer slip was rejected..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-rose-400"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={rejectingSlip || !rejectSlipReason.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {rejectingSlip
                    ? "Cancelling, Restoring Stock & Emailing..."
                    : "Reject Slip, Cancel & Restore Stock"}
                </button>
                <button
                  type="button"
                  onClick={() => setRejectSlipModal(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ADMIN-ONLY RETURN REFUND & 5% COMMISSION RETENTION MODAL */}
        {refundModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
              onClick={() => !refundBusy && setRefundModal(null)}
            />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (refundBusy) return;
                setRefundBusy(true);
                const parsedRate = Number(refundRetainRate);
                const ok = await processReturnRefund(refundModal.returnId, {
                  refundRef,
                  customRetainRate: Number.isFinite(parsedRate)
                    ? parsedRate
                    : undefined,
                });
                setRefundBusy(false);
                if (ok) {
                  setRefundModal(null);
                  setRefundRef("");
                }
              }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-emerald-200 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-[#091322]">
                    Admin Refund Settlement
                  </h3>
                  <p className="text-[11px] text-emerald-700 font-bold">
                    Daraz / Amazon Standard • 100% Buyer Refund
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !refundBusy && setRefundModal(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 p-3.5 text-xs space-y-1.5">
                <p className="font-extrabold text-[#091322]">
                  {refundModal.orderNumber} — {refundModal.productTitle}
                </p>
                <p className="text-slate-500">
                  Store: <strong>{refundModal.vendorName}</strong> (Normal
                  Commission: {refundModal.normalCommRate}%)
                </p>
                <div className="pt-2 mt-1 border-t border-slate-200 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">
                      Customer Refund (100%)
                    </p>
                    <p className="text-sm font-extrabold text-rose-600 tabular-nums">
                      {formatLKR(refundModal.amount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400 font-bold uppercase">
                      SHODEPSO Retained Fee
                    </p>
                    <p className="text-sm font-extrabold text-emerald-700 tabular-nums">
                      {formatLKR(
                        Math.round(
                          ((refundModal.amount *
                            (Number(refundRetainRate) || 0)) /
                            100) *
                            100
                        ) / 100
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    SHODEPSO Retain Rate (%) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    value={refundRetainRate}
                    onChange={(e) => setRefundRetainRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-extrabold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Refund Bank / Txn Ref
                  </label>
                  <input
                    value={refundRef}
                    onChange={(e) => setRefundRef(e.target.value)}
                    placeholder="e.g., REF-2026-4410"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Customer receives <strong>100% ({formatLKR(refundModal.amount)})</strong>.
                The retained <strong>{refundRetainRate || 0}%</strong> return handling
                commission is credited to SHODEPSO revenue and deducted from{" "}
                <strong>{refundModal.vendorName}</strong>&apos;s balance automatically.
              </p>

              <button
                type="submit"
                disabled={refundBusy}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {refundBusy
                  ? "Processing Refund & Ledger..."
                  : "Release Refund & Retain SHODEPSO Commission"}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
