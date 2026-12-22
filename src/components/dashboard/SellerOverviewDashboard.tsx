"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Building2,
  CreditCard,
  Lock,
  Megaphone,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  buildPaymentChannelSummaries,
  buildProductCommissionBreakdown,
  buildStoreFinanceSummaries,
  evaluateOrderItemsFinance,
} from "@/lib/finance";
import { Vendor } from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

type SellerNavTarget =
  | "products"
  | "orders"
  | "returns"
  | "requests"
  | "payouts";

const PIE_COLORS = [
  "#22A8E3",
  "#091322",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#F43F5E",
];

const STATUS_COLORS: Record<string, string> = {
  Delivered: "#10B981",
  Shipped: "#22A8E3",
  Packed: "#0E89C2",
  Confirmed: "#6366F1",
  Pending: "#F59E0B",
  Refunded: "#F43F5E",
  Cancelled: "#94A3B8",
};

export function SellerOverviewDashboard({
  vendor,
  onNavigate,
}: {
  vendor: Vendor;
  onNavigate: (tab: SellerNavTarget) => void;
}) {
  const {
    settings,
    vendors,
    products,
    orders,
    payouts,
    returnRequests,
    buyerRequests,
    currentUser,
  } = useMarketplace();

  const holdDays = settings.escrowHoldDays ?? 7;
  const returnShare = settings.returnCommissionShare ?? 50;

  const vendorProducts = useMemo(
    () => products.filter((p) => p.vendorId === vendor.id),
    [products, vendor.id]
  );

  const storeEvaluations = useMemo(() => {
    const all = evaluateOrderItemsFinance(
      orders,
      returnRequests,
      holdDays,
      returnShare
    );
    return all.filter((e) => e.item.vendorId === vendor.id);
  }, [orders, returnRequests, holdDays, returnShare, vendor.id]);

  const summary = useMemo(() => {
    const list = buildStoreFinanceSummaries({
      vendors: [vendor],
      allEvaluations: storeEvaluations,
      filteredEvaluations: storeEvaluations,
      payouts,
    });
    return list[0];
  }, [vendor, storeEvaluations, payouts]);

  const channelSummaries = useMemo(
    () => buildPaymentChannelSummaries(storeEvaluations),
    [storeEvaluations]
  );

  const productEarnings = useMemo(
    () => buildProductCommissionBreakdown(storeEvaluations, vendors),
    [storeEvaluations, vendors]
  );

  // Chronological 7-day padded timeline (fixes backwards diagonal line!)
  const dailyTimeline = useMemo(() => {
    const dateSet = new Set<string>();
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      dateSet.add(d.toISOString().slice(0, 10));
    }
    storeEvaluations.forEach((e) => {
      if (e.isCancelled) return;
      if (!e.isPaymentPaid && !e.isRefunded) return;
      const dk = String(
        e.order.paymentVerifiedAt || e.order.createdAt || ""
      ).slice(0, 10);
      if (dk) dateSet.add(dk);
    });

    const sortedDates = Array.from(dateSet).sort().slice(-10);
    const map = new Map<
      string,
      { gross: number; profit: number; commission: number }
    >();
    sortedDates.forEach((dk) =>
      map.set(dk, { gross: 0, profit: 0, commission: 0 })
    );

    for (const e of storeEvaluations) {
      if (e.isCancelled) continue;
      if (!e.isPaymentPaid && !e.isRefunded) continue;
      const dk = String(
        e.order.paymentVerifiedAt || e.order.createdAt || ""
      ).slice(0, 10);
      const b = map.get(dk);
      if (!b) continue;
      if (e.isRefunded) {
        b.commission += e.returnCommissionAmount;
        b.profit -= e.returnCommissionAmount;
      } else if (e.isPaymentPaid) {
        b.gross += e.grossAmount;
        b.profit += e.item.vendorEarning;
        b.commission += e.item.commissionAmount;
      }
    }

    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    return sortedDates.map((dk) => {
      const v = map.get(dk)!;
      const parts = dk.split("-");
      const label =
        parts.length === 3
          ? `${months[Number(parts[1]) - 1] || parts[1]} ${Number(parts[2])}`
          : dk;
      return {
        label,
        gross: Math.round(v.gross),
        profit: Math.round(v.profit),
        commission: Math.round(v.commission),
      };
    });
  }, [storeEvaluations]);

  // Order Status Pie
  const statusPie = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of storeEvaluations) {
      const key = e.isCancelled
        ? "Cancelled"
        : e.isRefunded
        ? "Refunded"
        : e.item.status.charAt(0).toUpperCase() + e.item.status.slice(1);
      counts[key] = (counts[key] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, value]) => ({
        name,
        value,
        color: STATUS_COLORS[name] || "#22A8E3",
      }))
      .sort((a, b) => b.value - a.value);
  }, [storeEvaluations]);

  // Payment Channels Pie
  const paymentPie = useMemo(() => {
    return channelSummaries
      .map((c, i) => ({
        name:
          c.method === "cod"
            ? "Cash on Delivery"
            : c.method === "bank_transfer"
            ? "Bank Transfer"
            : "Card Payment",
        value: Math.round(c.collectedAmount + c.pendingAmount),
        orders: c.orderCount,
        color: PIE_COLORS[i % PIE_COLORS.length],
      }))
      .filter((d) => d.value > 0 || d.orders > 0);
  }, [channelSummaries]);

  const activeToShip = storeEvaluations.filter(
    (e) =>
      !e.isCancelled &&
      e.item.status !== "delivered" &&
      !e.isRefunded
  ).length;

  const openReturnsCount = returnRequests.filter(
    (r) =>
      r.vendorId === vendor.id &&
      r.requestType === "return" &&
      (r.status === "pending" || r.status === "approved")
  ).length;

  const openBuyerLeads = buyerRequests.filter(
    (r) => r.status === "open" && r.customerId !== currentUser?.id
  ).length;

  const lowStockProducts = vendorProducts
    .filter((p) => p.stock <= 5 || (p.damagedStock || 0) > 0)
    .sort((a, b) => a.stock - b.stock);

  const recentStoreItems = useMemo(
    () =>
      [...storeEvaluations]
        .sort(
          (a, b) =>
            new Date(b.order.createdAt).getTime() -
            new Date(a.order.createdAt).getTime()
        )
        .slice(0, 5),
    [storeEvaluations]
  );

  if (!summary) return null;

  const netEscrowUnlock = Math.max(
    0,
    summary.inEscrowBalance - summary.returnRetentionCommission
  );

  return (
    <div className="space-y-6">
      {/* Live Store Performance Pulse Banner */}
      <div className="rounded-3xl shodepso-hero-bg text-white p-5 sm:p-6 border border-[#22A8E3]/30 shadow-lg relative overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-16 w-56 h-56 rounded-full bg-[#22A8E3]/25 blur-3xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#22A8E3]/25 text-[#38BDF8]">
                <Star className="w-3 h-3 fill-[#38BDF8]" />{" "}
                {vendor.rating.toFixed(1)} Store Rating
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-sky-100">
                {vendor.shipOnTime}% On-Time Ship
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-sky-100">
                Tier {vendor.commissionRate}% Commission
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold">
              Store Analytics &amp; Live Settlement Pulse
            </h2>
            <p className="text-xs text-sky-100/75">
              100% Live Supabase Earnings • {holdDays}-Day Escrow Protected •
              Instant R2 Catalog
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Truck className="w-3.5 h-3.5 text-[#38BDF8]" />
              To Fulfill ({activeToShip})
            </button>
            <button
              type="button"
              onClick={() => onNavigate("returns")}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              Returns ({openReturnsCount})
            </button>
            <button
              type="button"
              onClick={() => onNavigate("requests")}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Megaphone className="w-3.5 h-3.5 text-emerald-300" />
              Buyer Leads ({openBuyerLeads})
            </button>
          </div>
        </div>
      </div>

      {/* 4 Synchronized Executive Store KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Net Store Profit
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(summary.netSellerProfit)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Gross Collected:{" "}
            <strong className="text-[#091322]">
              {formatLKR(summary.grossCollectedRevenue)}
            </strong>{" "}
            ({summary.unitsSold} sold)
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              SHODEPSO Commission
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0E89C2] mt-2 tabular-nums">
            {formatLKR(summary.totalPlatformCommission)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Sales: {formatLKR(summary.normalCommission)} • Return Fee:{" "}
            <strong className="text-rose-600">
              {formatLKR(summary.returnRetentionCommission)}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-[#091322] text-white border border-[#22A8E3]/30 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-200">
              Wallet &amp; {holdDays}-Day Escrow
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#22A8E3]/20 text-[#38BDF8] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#38BDF8] mt-2 tabular-nums">
            {formatLKR(summary.availableToWithdraw)}
          </p>
          <p className="text-[11px] text-sky-100/80 mt-1 inline-flex items-center gap-1">
            <Lock className="w-3 h-3 text-amber-300" />
            In {holdDays}d Escrow:{" "}
            <strong className="text-amber-300">
              {formatLKR(netEscrowUnlock)}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Catalog &amp; Fulfillment
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#0E89C2] flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {vendorProducts.length} Live Items
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {activeToShip} active to ship •{" "}
            <strong
              className={
                lowStockProducts.length > 0
                  ? "text-amber-700"
                  : "text-emerald-700"
              }
            >
              {lowStockProducts.length} low/damaged stock
            </strong>
          </p>
        </div>
      </div>

      {/* ROW 1 CHARTS: Chronological Sales/Profit Composed Chart + Order Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
                Daily Gross Sales, Net Profit &amp; Commission
              </h3>
              <p className="text-xs text-slate-500">
                Chronological live trend from verified orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("payouts")}
              className="text-xs font-extrabold text-[#0E89C2] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Escrow &amp; Payouts <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dailyTimeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(val: number, name: string) => [
                    formatLKR(val),
                    name,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="gross"
                  name="Gross Sales"
                  fill="#22A8E3"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="commission"
                  name="Commission"
                  fill="#091322"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={36}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  name="Your Net Profit"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Status Donut */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
              Order Status Mix
            </h3>
            <p className="text-xs text-slate-500">
              {storeEvaluations.length} total order item(s) for{" "}
              {vendor.storeName}
            </p>
          </div>
          {statusPie.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No store orders yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3 mt-2">
              <div className="h-48 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {statusPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [
                        `${val} item(s)`,
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-extrabold text-[#091322]">
                    {storeEvaluations.length}
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 uppercase">
                    Orders
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {statusPie.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="inline-flex items-center gap-2 font-bold text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-extrabold text-[#091322] tabular-nums">
                      {entry.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ROW 2: PAYMENT CHANNEL DONUT + TOP SELLING PRODUCTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Payment Channel Donut */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#091322]">
              Sales by Payment Method
            </h3>
            <p className="text-[11px] text-slate-500">
              How customers pay at {vendor.storeName}
            </p>
          </div>
          {paymentPie.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No payment history yet.
            </div>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentPie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {paymentPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [
                        formatLKR(val),
                        name,
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {channelSummaries.map((ch, idx) => {
                  const Icon =
                    ch.method === "cod"
                      ? Banknote
                      : ch.method === "bank_transfer"
                      ? Building2
                      : CreditCard;
                  return (
                    <div
                      key={ch.method}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-600">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{
                            backgroundColor:
                              PIE_COLORS[idx % PIE_COLORS.length],
                          }}
                        />
                        <Icon className="w-3 h-3 text-slate-400" />
                        {ch.label} ({ch.orderCount})
                      </span>
                      <span className="font-extrabold text-[#091322] tabular-nums">
                        {formatLKR(ch.collectedAmount + ch.pendingAmount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Top Selling Products */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#22A8E3]" />
              Top Earning Products
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("products")}
              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
            >
              Manage Catalog →
            </button>
          </div>
          {productEarnings.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Once your orders are paid &amp; verified, your top products appear
              here live.
            </p>
          ) : (
            <div className="space-y-3">
              {productEarnings.slice(0, 5).map((p) => {
                const maxGross = Math.max(
                  1,
                  productEarnings[0]?.collectedGross || 1
                );
                const pct = Math.max(
                  6,
                  Math.round((p.collectedGross / maxGross) * 100)
                );
                return (
                  <div
                    key={p.productKey}
                    className="p-2.5 rounded-2xl bg-[#F9FCFE] border border-slate-100 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={p.productImage}
                          alt={p.productTitle}
                          className="w-9 h-9 rounded-xl object-cover bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#091322] truncate">
                            {p.productTitle}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {p.unitsSold} unit(s) sold • Comm{" "}
                            {formatLKR(p.totalCommission)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-extrabold text-emerald-700 tabular-nums">
                          {formatLKR(p.netSellerProfit)}
                        </p>
                        <p className="text-[10px] text-slate-400 tabular-nums">
                          Gross {formatLKR(p.collectedGross)}
                        </p>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full shodepso-cyan-gradient"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ROW 3: INVENTORY ALERTS + RECENT STORE ORDERS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              Inventory Health &amp; Stock Alerts
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("products")}
              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
            >
              Restock →
            </button>
          </div>
          {lowStockProducts.length === 0 ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800 font-bold">
              ✓ All {vendorProducts.length} product(s) have healthy live stock
              levels!
            </div>
          ) : (
            <div className="space-y-2.5">
              {lowStockProducts.slice(0, 4).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#F9FCFE] border border-slate-100"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-9 h-9 rounded-xl object-cover shrink-0"
                    />
                    <p className="text-xs font-bold text-[#091322] truncate">
                      {p.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-extrabold",
                        p.stock <= 2
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-800"
                      )}
                    >
                      {p.stock} left
                    </span>
                    {(p.damagedStock || 0) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold">
                        {p.damagedStock} bad
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#22A8E3]" />
              Recent Store Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
            >
              All Orders →
            </button>
          </div>
          {recentStoreItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No store orders yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentStoreItems.map((ev) => (
                <div
                  key={ev.item.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#F9FCFE] border border-slate-100"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#0E89C2]">
                        {ev.order.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[#091322] text-[9px] font-extrabold uppercase">
                        {ev.item.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#091322] truncate mt-0.5">
                      {ev.item.productTitle} × {ev.item.quantity}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-emerald-700 tabular-nums">
                      {ev.isRefunded
                        ? `-${formatLKR(ev.returnCommissionAmount)}`
                        : formatLKR(ev.item.vendorEarning)}
                    </p>
                    <p className="text-[10px] text-slate-400 uppercase font-bold">
                      {ev.order.paymentMethod.replace("_", " ")} •{" "}
                      {ev.order.paymentStatus.replace("_", " ")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
