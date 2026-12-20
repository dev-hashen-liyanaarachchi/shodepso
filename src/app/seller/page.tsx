"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  LayoutDashboard,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { OrderItemStatus } from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

type SellerTab = "overview" | "products" | "orders" | "payouts" | "settings";

const SELLER_CHART_DATA = [
  { day: "Mon", sales: 145000 },
  { day: "Tue", sales: 210000 },
  { day: "Wed", sales: 178000 },
  { day: "Thu", sales: 295000 },
  { day: "Fri", sales: 342000 },
  { day: "Sat", sales: 418000 },
  { day: "Sun", sales: 368000 },
];

const NEXT_STATUS: Record<OrderItemStatus, OrderItemStatus | null> = {
  pending: "confirmed",
  confirmed: "packed",
  packed: "shipped",
  shipped: "delivered",
  delivered: null,
  cancelled: null,
};

export default function SellerCenterPage() {
  const {
    vendors,
    products,
    orders,
    payouts,
    categories,
    addVendorProduct,
    updateProductStockOrPrice,
    deleteProduct,
    updateOrderItemStatus,
    requestPayout,
    updateVendorStoreProfile,
  } = useMarketplace();

  const approvedVendors = vendors.filter((v) => v.status === "approved");
  const [selectedVendorId, setSelectedVendorId] = useState(
    approvedVendors[0]?.id || "vnd-techzone"
  );
  const [activeTab, setActiveTab] = useState<SellerTab>("overview");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const vendor =
    vendors.find((v) => v.id === selectedVendorId) || approvedVendors[0];

  // Add Product Form State
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState(categories[0]?.slug || "mobiles-tablets");
  const [newPrice, setNewPrice] = useState("15990");
  const [newCompare, setNewCompare] = useState("19500");
  const [newStock, setNewStock] = useState("20");
  const [newShortDesc, setNewShortDesc] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newImage, setNewImage] = useState(
    "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=900&q=85"
  );
  const [newVariantName, setNewVariantName] = useState("Color");
  const [newVariantOpts, setNewVariantOpts] = useState("Midnight Navy, Ice Cyan");
  const [newFlash, setNewFlash] = useState(false);

  // Payout Form State
  const [payoutAmount, setPayoutAmount] = useState("50000");
  const [bankName, setBankName] = useState("Commercial Bank of Ceylon");
  const [accNumber, setAccNumber] = useState("8004921145");
  const [accHolder, setAccHolder] = useState(vendor?.storeName || "");

  // Store Settings State
  const [editStoreName, setEditStoreName] = useState(vendor?.storeName || "");
  const [editTagline, setEditTagline] = useState(vendor?.tagline || "");
  const [editCity, setEditCity] = useState(vendor?.city || "");
  const [editPhone, setEditPhone] = useState(vendor?.phone || "");
  const [editDesc, setEditDesc] = useState(vendor?.description || "");

  const handleVendorSwitch = (id: string) => {
    setSelectedVendorId(id);
    const v = vendors.find((x) => x.id === id);
    if (v) {
      setEditStoreName(v.storeName);
      setEditTagline(v.tagline);
      setEditCity(v.city);
      setEditPhone(v.phone);
      setEditDesc(v.description);
      setAccHolder(v.storeName);
    }
  };

  const vendorProducts = useMemo(
    () => products.filter((p) => p.vendorId === vendor?.id),
    [products, vendor?.id]
  );

  const vendorOrderItems = useMemo(() => {
    return orders.flatMap((order) =>
      order.items
        .filter((item) => item.vendorId === vendor?.id)
        .map((item) => ({ order, item }))
    );
  }, [orders, vendor?.id]);

  const vendorPayouts = useMemo(
    () => payouts.filter((p) => p.vendorId === vendor?.id),
    [payouts, vendor?.id]
  );

  const totalOrderEarnings = vendorOrderItems.reduce(
    (s, x) => s + x.item.vendorEarning,
    0
  );
  const totalCommissionPaid = vendorOrderItems.reduce(
    (s, x) => s + x.item.commissionAmount,
    0
  );
  const pendingShipCount = vendorOrderItems.filter(
    (x) => x.item.status !== "delivered" && x.item.status !== "cancelled"
  ).length;

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || !newTitle.trim()) return;
    addVendorProduct({
      vendorId: vendor.id,
      categorySlug: newCat,
      title: newTitle.trim(),
      shortDescription: newShortDesc.trim() || "Verified SHODEPSO seller item",
      description: newDesc.trim() || newShortDesc.trim() || newTitle.trim(),
      price: Number(newPrice) || 1000,
      compareAtPrice: Number(newCompare) > Number(newPrice) ? Number(newCompare) : undefined,
      stock: Number(newStock) || 10,
      imageUrl: newImage,
      isFlashDeal: newFlash,
      variantName: newVariantName,
      variantOptions: newVariantOpts,
    });
    setNewTitle("");
    setNewShortDesc("");
    setNewDesc("");
    setAddModalOpen(false);
    setActiveTab("products");
  };

  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    requestPayout({
      vendorId: vendor.id,
      amount: Number(payoutAmount) || 25000,
      bankName,
      accountNumber: accNumber,
      accountHolder: accHolder || vendor.storeName,
    });
  };

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    updateVendorStoreProfile(vendor.id, {
      storeName: editStoreName,
      tagline: editTagline,
      city: editCity,
      phone: editPhone,
      description: editDesc,
    });
  };

  const navItems: {
    id: SellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "products", label: "Products", icon: Package, badge: vendorProducts.length },
    { id: "orders", label: "Orders", icon: ShoppingBag, badge: pendingShipCount },
    { id: "payouts", label: "Earnings & Payouts", icon: Wallet },
    { id: "settings", label: "Store Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4FAFE] flex flex-col lg:flex-row">
      {/* Left Midnight Navy Sidebar */}
      <aside className="w-full lg:w-72 bg-[#091322] text-white flex flex-col justify-between shrink-0 border-r border-[#22A8E3]/20">
        <div>
          <div className="p-6 border-b border-white/10">
            <Link href="/">
              <ShodepsoLogo variant="dark" size="sm" />
            </Link>
            <div className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22A8E3]/20 text-[#38BDF8] text-[10px] font-extrabold uppercase tracking-wider">
              <Store className="w-3 h-3" /> Vendor Seller Center
            </div>
          </div>

          {/* Demo Vendor Switcher */}
          <div className="p-4 border-b border-white/10">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Active Seller Store
            </label>
            <select
              value={selectedVendorId}
              onChange={(e) => handleVendorSwitch(e.target.value)}
              className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]"
            >
              {approvedVendors.map((v) => (
                <option key={v.id} value={v.id} className="text-[#091322]">
                  {v.storeName} ({v.city})
                </option>
              ))}
            </select>
            {vendor && (
              <Link
                href={`/store/${vendor.slug}`}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8] hover:underline"
              >
                Preview Live Storefront <ExternalLink className="w-3 h-3" />
              </Link>
            )}
          </div>

          {/* Sidebar Nav */}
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
                          : "bg-[#22A8E3]/20 text-[#38BDF8]"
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
            <span>Back to Storefront</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#38BDF8]" />
          </Link>
          <Link
            href="/admin"
            className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#22A8E3]/15 hover:bg-[#22A8E3]/25 text-xs font-bold text-[#38BDF8] transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Switch to Admin
            </span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#091322]">
                {vendor?.storeName}
              </h1>
              {vendor?.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[11px] font-extrabold">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Commission Tier: <strong>{vendor?.commissionRate}%</strong> • Ship On-Time:{" "}
              <strong>{vendor?.shipOnTime}%</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 cursor-pointer w-fit"
          >
            <Plus className="w-4 h-4" />
            Add New Product
          </button>
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: "Lifetime Store Sales",
                  value: formatLKR((vendor?.totalSales || 0) + totalOrderEarnings),
                  sub: "+18.4% vs last month",
                  icon: DollarSign,
                },
                {
                  label: "Active Listings",
                  value: String(vendorProducts.length),
                  sub: "Live on SHODEPSO",
                  icon: Package,
                },
                {
                  label: "Orders to Fulfill",
                  value: String(pendingShipCount),
                  sub: "Ready for dispatch",
                  icon: Truck,
                },
                {
                  label: "Net Order Earnings",
                  value: formatLKR(totalOrderEarnings),
                  sub: `After ${vendor?.commissionRate}% fee`,
                  icon: Wallet,
                },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-slate-500">
                        {stat.label}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-extrabold text-[#091322] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="text-[11px] font-semibold text-[#0E89C2] mt-1">
                      {stat.sub}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Revenue Area Chart */}
            <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#22A8E3]" />
                    Weekly Sales Velocity (LKR)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time checkout volume across your listings
                  </p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={SELLER_CHART_DATA}>
                    <defs>
                      <linearGradient id="sellerCyan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22A8E3" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#22A8E3" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatLKR(val), "Sales"]}
                      contentStyle={{
                        borderRadius: "16px",
                        borderColor: "#22A8E3",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#22A8E3"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#sellerCyan)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === "products" && (
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#091322]">
                My Product Catalog ({vendorProducts.length})
              </h2>
              <span className="text-xs text-slate-500">
                Changes reflect immediately on the live storefront
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Product</th>
                    <th className="px-4 py-3.5">Price (LKR)</th>
                    <th className="px-4 py-3.5">Stock</th>
                    <th className="px-4 py-3.5">Sold</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F9FCFE]">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.images[0]}
                            alt={p.title}
                            className="w-11 h-11 rounded-xl object-cover shrink-0"
                          />
                          <div>
                            <p className="font-bold text-[#091322] line-clamp-1 max-w-xs">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-slate-400">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-extrabold text-[#091322] tabular-nums">
                        {formatLKR(p.price)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold tabular-nums">{p.stock}</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateProductStockOrPrice(p.id, p.price, p.stock + 5)
                            }
                            className="px-2 py-0.5 rounded-md bg-[#EFF8FD] hover:bg-[#22A8E3] text-[#0E89C2] hover:text-white text-[10px] font-bold cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-600 tabular-nums">
                        {p.soldCount}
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
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          aria-label="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#091322]">
                Order Fulfillment Queue ({vendorOrderItems.length})
              </h2>
              <p className="text-xs text-slate-500">
                Advancing status updates the buyer&apos;s live order tracker immediately
              </p>
            </div>

            {vendorOrderItems.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
                No orders assigned to this store yet. Place a test order in Checkout!
              </div>
            ) : (
              vendorOrderItems.map(({ order, item }) => {
                const next = NEXT_STATUS[item.status];
                return (
                  <div
                    key={item.id}
                    className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={item.productImage}
                        alt={item.productTitle}
                        className="w-16 h-16 rounded-2xl object-cover shrink-0"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-[#0E89C2]">
                            {order.orderNumber}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            • {order.customerName} ({order.shippingAddress.district})
                          </span>
                        </div>
                        <p className="text-sm font-extrabold text-[#091322] mt-0.5">
                          {item.productTitle}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.variantLabel} × {item.quantity} • Net Earning:{" "}
                          <strong className="text-[#091322]">
                            {formatLKR(item.vendorEarning)}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-xs font-extrabold uppercase">
                        {item.status}
                      </span>
                      {next ? (
                        <button
                          type="button"
                          onClick={() => updateOrderItemStatus(order.id, item.id, next)}
                          className="px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold transition-colors cursor-pointer capitalize"
                        >
                          Mark as {next}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" /> Completed
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* PAYOUTS TAB */}
        {activeTab === "payouts" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-[#091322]">
                Request Bank Payout
              </h2>
              <div className="rounded-2xl bg-[#091322] text-white p-4 flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-sky-200/80">Commission Deducted</p>
                  <p className="text-sm font-bold text-[#38BDF8]">
                    {formatLKR(totalCommissionPaid)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-sky-200/80">Net Order Earnings</p>
                  <p className="text-lg font-extrabold tabular-nums">
                    {formatLKR(totalOrderEarnings)}
                  </p>
                </div>
              </div>

              <form onSubmit={handlePayoutSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Withdrawal Amount (LKR)
                  </label>
                  <input
                    required
                    type="number"
                    min={1000}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Sri Lankan Bank
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  >
                    <option>Commercial Bank of Ceylon</option>
                    <option>Sampath Bank</option>
                    <option>Hatton National Bank (HNB)</option>
                    <option>Bank of Ceylon (BOC)</option>
                    <option>Nations Trust Bank (NTB)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Account Number
                  </label>
                  <input
                    required
                    value={accNumber}
                    onChange={(e) => setAccNumber(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Account Holder Name
                  </label>
                  <input
                    required
                    value={accHolder}
                    onChange={(e) => setAccHolder(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                >
                  Submit Payout Request
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-[#091322] mb-4">
                Payout History
              </h2>
              <div className="space-y-3">
                {vendorPayouts.length === 0 ? (
                  <p className="text-xs text-slate-500">No payouts requested yet.</p>
                ) : (
                  vendorPayouts.map((pay) => (
                    <div
                      key={pay.id}
                      className="p-4 rounded-2xl border border-slate-100 bg-[#F9FCFE] flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-extrabold text-[#091322] tabular-nums">
                          {formatLKR(pay.amount)}
                        </p>
                        <p className="text-xs text-slate-500">
                          {pay.bankName} • ****{pay.accountNumber.slice(-4)}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Requested {pay.requestedAt}
                        </p>
                      </div>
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
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveStore}
            className="max-w-2xl rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#091322]">
              Storefront Profile Settings
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Store Name
                </label>
                <input
                  value={editStoreName}
                  onChange={(e) => setEditStoreName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  City
                </label>
                <input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Tagline
                </label>
                <input
                  value={editTagline}
                  onChange={(e) => setEditTagline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Support Phone
                </label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Store Description
              </label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 rounded-2xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold transition-colors cursor-pointer"
            >
              Save Store Profile
            </button>
          </form>
        )}
      </main>

      {/* ADD NEW PRODUCT MODAL */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => setAddModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-[#091322]">
                Publish New Marketplace Listing
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-2 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4 mt-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Galaxy Watch Ultra Titanium 47mm"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Category
                  </label>
                  <select
                    value={newCat}
                    onChange={(e) => setNewCat(e.target.value)}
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
                    Initial Stock
                  </label>
                  <input
                    required
                    type="number"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Selling Price (LKR)
                  </label>
                  <input
                    required
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Original Price (Optional)
                  </label>
                  <input
                    type="number"
                    value={newCompare}
                    onChange={(e) => setNewCompare(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Image URL
                </label>
                <input
                  value={newImage}
                  onChange={(e) => setNewImage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Variant Label
                  </label>
                  <input
                    value={newVariantName}
                    onChange={(e) => setNewVariantName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Options (comma-separated)
                  </label>
                  <input
                    value={newVariantOpts}
                    onChange={(e) => setNewVariantOpts(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Short Highlight
                </label>
                <input
                  value={newShortDesc}
                  onChange={(e) => setNewShortDesc(e.target.value)}
                  placeholder="Key highlights buyers see immediately"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#091322] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFlash}
                  onChange={(e) => setNewFlash(e.target.checked)}
                  className="accent-[#22A8E3] w-4 h-4"
                />
                Feature in Live Flash Drops
              </label>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                Publish Product to SHODEPSO
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
