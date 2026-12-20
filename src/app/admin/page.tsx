"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Database,
  DollarSign,
  LayoutDashboard,
  Package,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Store,
  Users,
  Wallet,
  XCircle,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { ANALYTICS_SERIES } from "@/data/seedData";
import { cn, formatLKR } from "@/lib/utils";

type AdminTab =
  | "overview"
  | "vendors"
  | "products"
  | "orders"
  | "payouts"
  | "cms";

export default function AdminPanelPage() {
  const {
    isSupabaseLive,
    settings,
    vendors,
    products,
    orders,
    payouts,
    categories,
    getVendorById,
    updateVendorStatus,
    updateVendorCommission,
    moderateProduct,
    toggleProductFlashDeal,
    verifyOrderPayment,
    updatePayoutStatus,
    updatePlatformSettings,
    resetDemoData,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  // CMS Local Form State
  const [announcement, setAnnouncement] = useState(settings.announcementText);
  const [freeThreshold, setFreeThreshold] = useState(
    String(settings.freeShippingThreshold)
  );
  const [defaultComm, setDefaultComm] = useState(
    String(settings.defaultCommissionRate)
  );
  const [hero1, setHero1] = useState(settings.heroTitleLine1);
  const [hero2, setHero2] = useState(settings.heroTitleLine2);
  const [heroSub, setHeroSub] = useState(settings.heroSubtitle);

  const pendingVendors = vendors.filter((v) => v.status === "pending");
  const approvedVendors = vendors.filter((v) => v.status === "approved");
  const pendingProducts = products.filter((p) => p.status === "pending");
  const pendingPayouts = payouts.filter((p) => p.status !== "paid");
  const awaitingBankOrders = orders.filter(
    (o) => o.paymentStatus === "awaiting_verification"
  );

  const totalOrdersGMV = useMemo(
    () => orders.reduce((s, o) => s + o.total, 0),
    [orders]
  );
  const totalCommission = useMemo(
    () =>
      orders.reduce(
        (s, o) =>
          s + o.items.reduce((is, item) => is + item.commissionAmount, 0),
        0
      ),
    [orders]
  );

  const categoryChartData = useMemo(() => {
    return categories.slice(0, 6).map((c) => ({
      name: c.name.split(" ")[0],
      products: products.filter((p) => p.categorySlug === c.slug).length,
      sold: products
        .filter((p) => p.categorySlug === c.slug)
        .reduce((s, p) => s + p.soldCount, 0),
    }));
  }, [categories, products]);

  const handleSaveCMS = (e: React.FormEvent) => {
    e.preventDefault();
    updatePlatformSettings({
      announcementText: announcement,
      freeShippingThreshold: Number(freeThreshold) || 5000,
      defaultCommissionRate: Number(defaultComm) || 8,
      heroTitleLine1: hero1,
      heroTitleLine2: hero2,
      heroSubtitle: heroSub,
    });
  };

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
      id: "payouts",
      label: "Payouts & Finance",
      icon: Wallet,
      badge: pendingPayouts.length,
    },
    { id: "cms", label: "Storefront CMS", icon: Sliders },
  ];

  return (
    <div className="min-h-screen bg-[#F4FAFE] flex flex-col lg:flex-row">
      {/* Midnight Navy Super Admin Sidebar */}
      <aside className="w-full lg:w-72 bg-[#091322] text-white flex flex-col justify-between shrink-0 border-r border-[#22A8E3]/25">
        <div>
          <div className="p-6 border-b border-white/10">
            <Link href="/">
              <ShodepsoLogo variant="dark" size="sm" />
            </Link>
            <div className="mt-4 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22A8E3]/20 text-[#38BDF8] text-[10px] font-extrabold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" /> Super Admin
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <Database className="w-3 h-3 text-[#38BDF8]" />
                {isSupabaseLive ? "Supabase" : "Demo DB"}
              </span>
            </div>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    "w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer",
                    active
                      ? "shodepso-cyan-gradient text-white shadow-lg shadow-[#22A8E3]/25"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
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

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            href="/"
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 transition-colors"
          >
            <span>Live Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
          </Link>
          <Link
            href="/seller"
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#22A8E3]/15 hover:bg-[#22A8E3]/25 text-xs font-bold text-[#38BDF8] transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" /> Seller Center
            </span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Console Area */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <h1 className="text-2xl font-extrabold text-[#091322]">
              SHODEPSO Command Console
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-Vendor Marketplace Governance • Commission Engine • Real-Time CMS
            </p>
          </div>
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#22A8E3] text-xs font-bold text-slate-600 hover:text-[#091322] cursor-pointer w-fit"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
          </button>
        </div>

        {/* 1. OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: "Monthly Platform GMV",
                  value: formatLKR(4280000 + totalOrdersGMV),
                  sub: "+22.6% MoM Growth",
                  icon: DollarSign,
                },
                {
                  label: "Commission Revenue",
                  value: formatLKR(342400 + totalCommission),
                  sub: `Avg ${settings.defaultCommissionRate}% Take Rate`,
                  icon: BarChart3,
                },
                {
                  label: "Active Verified Vendors",
                  value: String(approvedVendors.length),
                  sub: `${pendingVendors.length} pending KYC approval`,
                  icon: Store,
                },
                {
                  label: "Marketplace Listings",
                  value: String(products.length),
                  sub: `${pendingProducts.length} awaiting moderation`,
                  icon: Package,
                },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-slate-500">
                        {kpi.label}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-[#091322] text-[#38BDF8] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-extrabold text-[#091322] tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0E89C2] mt-1">
                      {kpi.sub}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* GMV & Commission Growth Chart */}
              <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
                <h2 className="text-base font-extrabold text-[#091322] mb-1">
                  Marketplace GMV Trajectory (LKR)
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                  6-month multi-vendor sales &amp; platform commission growth
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={ANALYTICS_SERIES}>
                      <defs>
                        <linearGradient id="adminGmv" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22A8E3" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#22A8E3" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748B" }}
                        tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                      />
                      <Tooltip
                        formatter={(val: number) => [formatLKR(val), "GMV"]}
                        contentStyle={{
                          borderRadius: "16px",
                          borderColor: "#22A8E3",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="gmv"
                        stroke="#091322"
                        strokeWidth={3}
                        fill="url(#adminGmv)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Category Units Sold Chart */}
              <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
                <h2 className="text-base font-extrabold text-[#091322] mb-1">
                  Top Categories by Units Sold
                </h2>
                <p className="text-xs text-slate-500 mb-5">
                  Live catalog velocity across departments
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "16px",
                          borderColor: "#22A8E3",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="sold" fill="#22A8E3" radius={[10, 10, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. VENDORS & KYC APPROVALS TAB */}
        {activeTab === "vendors" && (
          <div className="space-y-6">
            {/* Pending Applications Queue */}
            <div className="rounded-3xl bg-white border border-[#22A8E3]/30 p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-[#091322] mb-4">
                Pending Seller KYC Applications ({pendingVendors.length})
              </h2>
              {pendingVendors.length === 0 ? (
                <p className="text-xs text-slate-500">
                  All seller applications have been reviewed!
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
                            Pending Review
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Owner: <strong>{v.ownerName}</strong> • {v.city} • {v.email}
                        </p>
                        <p className="text-xs text-slate-600 mt-2">{v.description}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateVendorStatus(v.id, "approved", true)}
                          className="flex-1 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Verify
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

            {/* All Vendors Directory & Commission Control */}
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
                    {vendors.map((v) => (
                      <tr key={v.id} className="hover:bg-[#F9FCFE]">
                        <td className="px-6 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-[#091322] text-[#38BDF8] flex items-center justify-center font-extrabold text-xs">
                              {v.accentInitials}
                            </div>
                            <div>
                              <p className="font-extrabold text-[#091322] inline-flex items-center gap-1">
                                {v.storeName}
                                {v.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                                )}
                              </p>
                              <p className="text-[11px] text-slate-400">{v.ownerName}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 font-semibold">
                          {v.city}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={v.commissionRate}
                            onChange={(e) =>
                              updateVendorCommission(v.id, Number(e.target.value))
                            }
                            className="rounded-lg border border-slate-200 bg-[#F7FBFE] px-2 py-1 text-xs font-bold text-[#091322]"
                          >
                            {[5, 6, 7, 8, 10, 12, 15].map((rate) => (
                              <option key={rate} value={rate}>
                                {rate}%
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase",
                              v.status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : v.status === "pending"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                            )}
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          {v.status === "approved" ? (
                            <button
                              type="button"
                              onClick={() => updateVendorStatus(v.id, "suspended", false)}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateVendorStatus(v.id, "approved", true)}
                              className="px-3 py-1.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-[11px] font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. PRODUCT MODERATION TAB */}
        {activeTab === "products" && (
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#091322]">
                Catalog Moderation &amp; Flash Deal Curation ({products.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Vendor</th>
                    <th className="px-4 py-3.5">Price</th>
                    <th className="px-4 py-3.5">Flash Deal</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Moderation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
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
                        <td className="px-4 py-3.5 text-slate-600 font-semibold">
                          {vendor?.storeName}
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-[#091322] tabular-nums">
                          {formatLKR(p.price)}
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleProductFlashDeal(p.id)}
                            className={cn(
                              "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold cursor-pointer",
                              p.isFlashDeal
                                ? "bg-[#22A8E3] text-white"
                                : "bg-slate-100 text-slate-500 hover:bg-[#EFF8FD]"
                            )}
                          >
                            <Zap className="w-3 h-3" />
                            {p.isFlashDeal ? "Live Flash" : "Make Flash"}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase",
                              p.status === "active"
                                ? "bg-emerald-50 text-emerald-700"
                                : p.status === "pending"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                            )}
                          >
                            {p.status}
                          </span>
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
                              className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-[11px] font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. ORDERS & BANK VERIFICATION TAB */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-[#091322]">
              Platform Orders &amp; Escrow Payment Oversight ({orders.length})
            </h2>
            {orders.map((order) => (
              <div
                key={order.id}
                className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#091322]">
                      {order.orderNumber}
                    </span>
                    <span className="text-xs text-slate-500">
                      • {order.customerName} ({order.shippingAddress.district})
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold uppercase">
                      {order.paymentMethod.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {order.items.length} vendor item(s) • Total:{" "}
                    <strong className="text-[#091322]">{formatLKR(order.total)}</strong>
                    {order.bankSlipName && (
                      <span className="ml-2 text-[#0E89C2] font-semibold">
                        Slip: {order.bankSlipName}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-extrabold uppercase",
                      order.paymentStatus === "paid"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    )}
                  >
                    {order.paymentStatus.replace("_", " ")}
                  </span>
                  {order.paymentStatus !== "paid" && (
                    <button
                      type="button"
                      onClick={() => verifyOrderPayment(order.id)}
                      className="px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Verify &amp; Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 5. PAYOUTS & FINANCE TAB */}
        {activeTab === "payouts" && (
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-base font-extrabold text-[#091322]">
                Vendor Bank Payout Requests ({payouts.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {payouts.map((pay) => (
                <div
                  key={pay.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FCFE]"
                >
                  <div>
                    <p className="text-sm font-extrabold text-[#091322]">
                      {pay.vendorName} —{" "}
                      <span className="text-[#0E89C2] tabular-nums">
                        {formatLKR(pay.amount)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {pay.bankName} • Acc: {pay.accountNumber} ({pay.accountHolder})
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Requested: {pay.requestedAt}
                      {pay.paidAt && ` • Disbursed: ${pay.paidAt}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-[10px] font-extrabold uppercase",
                        pay.status === "paid"
                          ? "bg-emerald-50 text-emerald-700"
                          : pay.status === "processing"
                          ? "bg-[#EFF8FD] text-[#0E89C2]"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {pay.status}
                    </span>
                    {pay.status !== "paid" && (
                      <button
                        type="button"
                        onClick={() => updatePayoutStatus(pay.id, "paid")}
                        className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                      >
                        Approve &amp; Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. LIVE STOREFRONT CMS TAB */}
        {activeTab === "cms" && (
          <form
            onSubmit={handleSaveCMS}
            className="max-w-2xl rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#22A8E3]" />
              <div>
                <h2 className="text-base font-extrabold text-[#091322]">
                  Live Storefront CMS &amp; Platform Rules
                </h2>
                <p className="text-xs text-slate-500">
                  Changes publish immediately to the homepage hero &amp; top utility bar
                </p>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Top Utility Announcement Bar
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
                  Free Shipping Threshold (LKR)
                </label>
                <input
                  type="number"
                  value={freeThreshold}
                  onChange={(e) => setFreeThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Default Seller Commission (%)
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
                  Hero Headline Line 1
                </label>
                <input
                  value={hero1}
                  onChange={(e) => setHero1(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Hero Headline Line 2 (Cyan Gradient)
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

            <button
              type="submit"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 cursor-pointer"
            >
              Publish Storefront Changes Live
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
