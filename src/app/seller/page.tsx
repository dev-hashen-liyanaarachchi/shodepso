"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Lock,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  Upload,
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
    authLoading,
    currentUser,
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

  const accessibleVendors = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === "admin") return vendors;
    return vendors.filter((v) => v.ownerId === currentUser.id);
  }, [currentUser, vendors]);

  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<SellerTab>("overview");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (accessibleVendors.length > 0 && !selectedVendorId) {
      setSelectedVendorId(accessibleVendors[0].id);
    }
  }, [accessibleVendors, selectedVendorId]);

  const vendor =
    accessibleVendors.find((v) => v.id === selectedVendorId) ||
    accessibleVendors[0] ||
    null;

  // Add Product Form State (with real multi-file R2 Upload!)
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState("mobiles-tablets");
  const [newPrice, setNewPrice] = useState("");
  const [newCompare, setNewCompare] = useState("");
  const [newStock, setNewStock] = useState("10");
  const [newShortDesc, setNewShortDesc] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [newVariantName, setNewVariantName] = useState("Color");
  const [newVariantOpts, setNewVariantOpts] = useState("Standard");
  const [newWarranty, setNewWarranty] = useState("1 Year Seller Warranty");
  const [newFlash, setNewFlash] = useState(false);

  // Payout Form State
  const [payoutAmount, setPayoutAmount] = useState("");
  const [bankName, setBankName] = useState("Commercial Bank of Ceylon");
  const [accNumber, setAccNumber] = useState("");
  const [accHolder, setAccHolder] = useState("");

  // Store Settings State
  const [editStoreName, setEditStoreName] = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editLogoFile, setEditLogoFile] = useState<File | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.slug === newCat)) {
      setNewCat(categories[0].slug);
    }
  }, [categories, newCat]);

  useEffect(() => {
    if (vendor) {
      setEditStoreName(vendor.storeName);
      setEditTagline(vendor.tagline);
      setEditCity(vendor.city);
      setEditPhone(vendor.phone);
      setEditDesc(vendor.description);
      setAccHolder(vendor.storeName);
    }
  }, [vendor]);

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

  // Dynamic chart from live orders
  const liveSalesChart = useMemo(() => {
    const map = new Map<string, number>();
    vendorOrderItems.forEach(({ order, item }) => {
      const day = String(order.createdAt || "").slice(0, 10) || "Today";
      map.set(day, (map.get(day) || 0) + item.vendorEarning);
    });
    if (map.size === 0) {
      return [{ day: "No sales yet", sales: 0 }];
    }
    return Array.from(map.entries()).map(([day, sales]) => ({ day, sales }));
  }, [vendorOrderItems]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setImageFiles(files);
    const urls = files.map((f) => URL.createObjectURL(f));
    setImagePreviews(urls);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor || !newTitle.trim() || publishing) return;
    setPublishing(true);
    const created = await addVendorProduct({
      vendorId: vendor.id,
      categorySlug: newCat,
      title: newTitle.trim(),
      shortDescription: newShortDesc.trim() || "Verified SHODEPSO seller item",
      description: newDesc.trim() || newShortDesc.trim() || newTitle.trim(),
      price: Number(newPrice) || 1000,
      compareAtPrice:
        Number(newCompare) > Number(newPrice) ? Number(newCompare) : undefined,
      stock: Number(newStock) || 10,
      imageFiles,
      warranty: newWarranty,
      isFlashDeal: newFlash,
      variantName: newVariantName,
      variantOptions: newVariantOpts,
    });
    setPublishing(false);
    if (created) {
      setNewTitle("");
      setNewPrice("");
      setNewCompare("");
      setNewShortDesc("");
      setNewDesc("");
      setImageFiles([]);
      setImagePreviews([]);
      setAddModalOpen(false);
      setActiveTab("products");
    }
  };

  const handlePayoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    await requestPayout({
      vendorId: vendor.id,
      amount: Number(payoutAmount) || 0,
      bankName,
      accountNumber: accNumber,
      accountHolder: accHolder || vendor.storeName,
    });
    setPayoutAmount("");
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendor) return;
    await updateVendorStoreProfile(
      vendor.id,
      {
        storeName: editStoreName,
        tagline: editTagline,
        city: editCity,
        phone: editPhone,
        description: editDesc,
      },
      editLogoFile
    );
    setEditLogoFile(null);
  };

  // ================= AUTH & VENDOR STATUS GUARDS =================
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
          <div className="w-12 h-12 rounded-2xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            Seller Sign-In Required
          </h1>
          <p className="text-xs text-slate-500">
            Sign in with your Supabase account to access your SHODEPSO Seller
            Center and upload products to Cloudflare R2.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/auth"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Sign In / Register
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!vendor) {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
          <ShodepsoLogo size="md" className="mx-auto" />
          <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
            <Store className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#091322]">
            No Seller Store Registered Yet
          </h1>
          <p className="text-xs text-slate-500">
            Open your verified SHODEPSO store in 1 minute to start listing
            products and accepting islandwide orders.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <Link
              href="/auth?tab=seller"
              className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Register Your Store
            </Link>
            <Link
              href="/"
              className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold"
            >
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (vendor.status !== "approved" && currentUser.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#F4FAFE] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[32px] bg-white border border-amber-300 p-8 text-center shadow-xl space-y-4">
          <Clock className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-extrabold text-[#091322]">
            {vendor.storeName} — {vendor.status.toUpperCase()}
          </h1>
          <p className="text-xs text-slate-600">
            Your seller application is currently waiting for Super Admin approval.
            Once approved, you can publish products and manage orders here.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-3 rounded-2xl bg-[#091322] text-white text-xs font-extrabold"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const navItems: {
    id: SellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    {
      id: "products",
      label: "Products",
      icon: Package,
      badge: vendorProducts.length,
    },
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
              <Store className="w-3 h-3" /> Live Seller Center
            </div>
          </div>

          <div className="p-4 border-b border-white/10">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
              Active Store
            </label>
            {accessibleVendors.length > 1 ? (
              <select
                value={vendor.id}
                onChange={(e) => setSelectedVendorId(e.target.value)}
                className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]"
              >
                {accessibleVendors.map((v) => (
                  <option key={v.id} value={v.id} className="text-[#091322]">
                    {v.storeName} ({v.status})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm font-extrabold text-white">
                {vendor.storeName}
              </p>
            )}
            <Link
              href={`/store/${vendor.slug}`}
              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8] hover:underline"
            >
              Preview Live Storefront <ExternalLink className="w-3 h-3" />
            </Link>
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
          {currentUser.role === "admin" && (
            <Link
              href="/admin"
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#22A8E3]/15 hover:bg-[#22A8E3]/25 text-xs font-bold text-[#38BDF8] transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" /> Admin Console
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-[#091322]">
                {vendor.storeName}
              </h1>
              {vendor.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[11px] font-extrabold">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Commission Tier: <strong>{vendor.commissionRate}%</strong> •
              Cloudflare R2 Media Enabled
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 cursor-pointer w-fit"
          >
            <Plus className="w-4 h-4" />
            Add Product (R2 Upload)
          </button>
        </div>

        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: "Net Order Earnings",
                  value: formatLKR(totalOrderEarnings),
                  sub: `After ${vendor.commissionRate}% commission`,
                  icon: DollarSign,
                },
                {
                  label: "Published Products",
                  value: String(vendorProducts.length),
                  sub: "Stored in Supabase + R2",
                  icon: Package,
                },
                {
                  label: "Orders to Fulfill",
                  value: String(pendingShipCount),
                  sub: "Active shipments",
                  icon: Truck,
                },
                {
                  label: "Platform Commission",
                  value: formatLKR(totalCommissionPaid),
                  sub: "Transparent take rate",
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

            <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2 mb-5">
                <BarChart3 className="w-4 h-4 text-[#22A8E3]" />
                Live Earnings Trend (LKR)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={liveSalesChart}>
                    <defs>
                      <linearGradient id="sellerCyan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22A8E3" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#22A8E3" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip
                      formatter={(val: number) => [formatLKR(val), "Earnings"]}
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

        {/* PRODUCTS */}
        {activeTab === "products" && (
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#091322]">
                My Product Catalog ({vendorProducts.length})
              </h2>
            </div>

            {vendorProducts.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <p className="text-sm font-bold text-[#091322]">
                  No products yet
                </p>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                >
                  Publish Your First Product
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-3.5">Product</th>
                      <th className="px-4 py-3.5">Price</th>
                      <th className="px-4 py-3.5">Stock</th>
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
                              className="w-11 h-11 rounded-xl object-cover shrink-0 bg-[#F4FAFE]"
                            />
                            <div>
                              <p className="font-bold text-[#091322] line-clamp-1 max-w-xs">
                                {p.title}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                ID: {p.id.slice(0, 8)} • {p.sku}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-extrabold text-[#091322] tabular-nums">
                          {formatLKR(p.price)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold tabular-nums">
                              {p.stock}
                            </span>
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
            )}
          </div>
        )}

        {/* ORDERS */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <h2 className="text-base font-extrabold text-[#091322]">
              Order Fulfillment Queue ({vendorOrderItems.length})
            </h2>
            {vendorOrderItems.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-500">
                No customer orders for this store yet.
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
                        <span className="text-xs font-extrabold text-[#0E89C2]">
                          {order.orderNumber} • {order.customerName} (
                          {order.shippingAddress.district})
                        </span>
                        <p className="text-sm font-extrabold text-[#091322] mt-0.5">
                          {item.productTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.variantLabel} × {item.quantity} • Earning:{" "}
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
                          onClick={() =>
                            updateOrderItemStatus(order.id, item.id, next)
                          }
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

        {/* PAYOUTS */}
        {activeTab === "payouts" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-[#091322]">
                Request Bank Payout
              </h2>
              <form onSubmit={handlePayoutSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Amount (LKR)
                  </label>
                  <input
                    required
                    type="number"
                    min={1000}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="25000"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Bank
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
                Payout History ({vendorPayouts.length})
              </h2>
              <div className="space-y-3">
                {vendorPayouts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No payouts requested yet.
                  </p>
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
                          {pay.bankName} • {pay.accountNumber}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold uppercase">
                        {pay.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveStore}
            className="max-w-2xl rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#091322]">
              Storefront Profile &amp; R2 Logo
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
                Update Store Logo (Cloudflare R2)
              </label>
              <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#22A8E3]/40 rounded-xl p-3 bg-[#F7FBFE] cursor-pointer hover:bg-[#EFF8FD] text-xs font-bold text-[#091322]">
                <Upload className="w-4 h-4 text-[#22A8E3]" />
                <span>
                  {editLogoFile ? editLogoFile.name : "Upload New Store Logo"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setEditLogoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Description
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

      {/* ADD NEW PRODUCT MODAL (Real Multi-Image Cloudflare R2 Upload) */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !publishing && setAddModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-[#091322]">
                  Publish Product to Supabase + R2
                </h3>
                <p className="text-[11px] text-slate-500">
                  Images upload directly to R2 under{" "}
                  <code>products/&#123;product_id&#125;/...</code>
                </p>
              </div>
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
                  Product Images (Uploads to Cloudflare R2)
                </label>
                <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-[#22A8E3]/45 rounded-2xl p-5 bg-[#F7FBFE] hover:bg-[#EFF8FD] cursor-pointer transition-colors">
                  <ImagePlus className="w-6 h-6 text-[#22A8E3]" />
                  <span className="text-xs font-extrabold text-[#091322]">
                    {imageFiles.length > 0
                      ? `${imageFiles.length} image(s) selected`
                      : "Click to select product photos (PNG / JPG / WebP)"}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Select multiple photos for hover angle preview
                  </span>
                  <input
                    required
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                </label>

                {imagePreviews.length > 0 && (
                  <div className="flex gap-2 mt-2.5 overflow-x-auto pb-1">
                    {imagePreviews.map((src) => (
                      <img
                        key={src}
                        src={src}
                        alt="Preview"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Product Title
                </label>
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Samsung Galaxy A56 5G (256GB)"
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
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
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
                    Stock Quantity
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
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
                    min={1}
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="12990"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Compare Price (Optional)
                  </label>
                  <input
                    type="number"
                    value={newCompare}
                    onChange={(e) => setNewCompare(e.target.value)}
                    placeholder="15990"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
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
                  Warranty
                </label>
                <input
                  value={newWarranty}
                  onChange={(e) => setNewWarranty(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Short Highlight
                </label>
                <input
                  required
                  value={newShortDesc}
                  onChange={(e) => setNewShortDesc(e.target.value)}
                  placeholder="Key highlights shown to buyers"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Full Description
                </label>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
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
                disabled={publishing}
                className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {publishing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading to R2 &amp; Saving to Supabase...
                  </>
                ) : (
                  "Publish Product Live"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
