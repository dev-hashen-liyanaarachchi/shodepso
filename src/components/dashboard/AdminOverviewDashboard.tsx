"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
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
import { cn, formatLKR } from "@/lib/utils";

type AdminNavTarget =
  | "vendors"
  | "products"
  | "orders"
  | "returns"
  | "complaints"
  | "payouts";

const PIE_COLORS = [
  "#22A8E3",
  "#091322",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#F43F5E",
  "#06B6D4",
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

function buildLast7DaysTimeline(
  evaluations: ReturnType<typeof evaluateOrderItemsFinance>
) {
  const days: {
    dateKey: string;
    label: string;
    gross: number;
    commission: number;
    sellerProfit: number;
  }[] = [];

  // Collect all unique dates from evaluations + ensure at least 7 chronological days ending today
  const dateSet = new Set<string>();
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    dateSet.add(d.toISOString().slice(0, 10));
  }
  evaluations.forEach((e) => {
    if (e.isCancelled) return;
    if (!e.isPaymentPaid && !e.isRefunded) return;
    const dk = String(e.order.paymentVerifiedAt || e.order.createdAt || "").slice(
      0,
      10
    );
    if (dk) dateSet.add(dk);
  });

  const sortedDates = Array.from(dateSet).sort().slice(-10);
  const map = new Map<
    string,
    { gross: number; commission: number; sellerProfit: number }
  >();
  sortedDates.forEach((dk) =>
    map.set(dk, { gross: 0, commission: 0, sellerProfit: 0 })
  );

  for (const e of evaluations) {
    if (e.isCancelled) continue;
    if (!e.isPaymentPaid && !e.isRefunded) continue;
    const dk = String(e.order.paymentVerifiedAt || e.order.createdAt || "").slice(
      0,
      10
    );
    const bucket = map.get(dk);
    if (!bucket) continue;
    if (e.isRefunded) {
      bucket.commission += e.returnCommissionAmount;
      bucket.sellerProfit -= e.returnCommissionAmount;
    } else if (e.isPaymentPaid) {
      bucket.gross += e.grossAmount;
      bucket.commission += e.item.commissionAmount;
      bucket.sellerProfit += e.item.vendorEarning;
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

  for (const dk of sortedDates) {
    const val = map.get(dk)!;
    const parts = dk.split("-");
    const label =
      parts.length === 3
        ? `${months[Number(parts[1]) - 1] || parts[1]} ${Number(parts[2])}`
        : dk;
    days.push({
      dateKey: dk,
      label,
      gross: Math.round(val.gross),
      commission: Math.round(val.commission),
      sellerProfit: Math.round(val.sellerProfit),
    });
  }

  return days;
}

export function AdminOverviewDashboard({
  onNavigate,
}: {
  onNavigate: (tab: AdminNavTarget) => void;
}) {
  const {
    settings,
    vendors,
    products,
    categories,
    orders,
    payouts,
    returnRequests,
    adminUnreadCount,
  } = useMarketplace();

  const holdDays = settings.escrowHoldDays ?? 7;
  const returnShare = settings.returnCommissionShare ?? 50;

  const evaluations = useMemo(
    () =>
      evaluateOrderItemsFinance(orders, returnRequests, holdDays, returnShare),
    [orders, returnRequests, holdDays, returnShare]
  );

  const storeSummaries = useMemo(
    () =>
      buildStoreFinanceSummaries({
        vendors,
        allEvaluations: evaluations,
        filteredEvaluations: evaluations,
        payouts,
      }),
    [vendors, evaluations, payouts]
  );

  const productCommissions = useMemo(
    () => buildProductCommissionBreakdown(evaluations, vendors),
    [evaluations, vendors]
  );

  const channelSummaries = useMemo(
    () => buildPaymentChannelSummaries(evaluations),
    [evaluations]
  );

  const timelineData = useMemo(
    () => buildLast7DaysTimeline(evaluations),
    [evaluations]
  );

  // Actionable queues
  const pendingVendors = vendors.filter((v) => v.status === "pending").length;
  const approvedVendors = vendors.filter((v) => v.status === "approved").length;
  const activeProducts = products.filter((p) => p.status === "active").length;
  const pendingProducts = products.filter((p) => p.status === "pending").length;
  const pendingBankSlips = orders.filter(
    (o) =>
      o.paymentMethod === "bank_transfer" &&
      o.paymentStatus === "awaiting_verification" &&
      o.items.some((i) => i.status !== "cancelled")
  ).length;
  const pendingCodCount = orders.filter(
    (o) =>
      o.paymentMethod === "cod" &&
      o.paymentStatus !== "paid" &&
      o.items.some((i) => i.status !== "cancelled")
  ).length;
  const openReturnsCount = returnRequests.filter(
    (r) =>
      r.requestType === "return" &&
      (r.status === "pending" || r.status === "approved")
  ).length;
  const pendingPayoutsCount = payouts.filter((p) => p.status !== "paid").length;

  // Synchronized Executive KPIs (100% matches AdminFinanceConsole!)
  const kpis = useMemo(() => {
    let grossCollected = 0;
    let salesComm = 0;
    let returnComm = 0;
    let refunds = 0;
    let unitsSold = 0;
    let deliveredItems = 0;
    let totalNonCancelledItems = 0;

    for (const e of evaluations) {
      if (e.isCancelled) continue;
      totalNonCancelledItems++;
      if (e.isDelivered) deliveredItems++;
      if (e.isRefunded) {
        refunds += e.grossAmount;
        returnComm += e.returnCommissionAmount;
      } else if (e.isPaymentPaid) {
        grossCollected += e.grossAmount;
        salesComm += e.item.commissionAmount;
        unitsSold += e.item.quantity;
      }
    }

    const inEscrow = storeSummaries.reduce(
      (s, st) => s + st.netEscrowBalance,
      0
    );
    const availablePayable = storeSummaries.reduce(
      (s, st) => s + st.availableToWithdraw,
      0
    );
    const fulfillmentRate =
      totalNonCancelledItems > 0
        ? Math.round((deliveredItems / totalNonCancelledItems) * 100)
        : 100;

    return {
      grossCollected,
      salesComm,
      returnComm,
      totalComm: salesComm + returnComm,
      refunds,
      unitsSold,
      inEscrow,
      availablePayable,
      fulfillmentRate,
      deliveredItems,
      totalNonCancelledItems,
    };
  }, [evaluations, storeSummaries]);

  // Order Fulfillment Status Donut Data
  const orderStatusPie = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of evaluations) {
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
  }, [evaluations]);

  // Payment Channels Pie Data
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

  // Store GMV Share Pie Data
  const storeSharePie = useMemo(() => {
    return storeSummaries
      .filter((s) => s.grossCollectedRevenue > 0 || s.refundsIssued > 0)
      .map((s, i) => ({
        name: s.storeName,
        value: Math.max(1, Math.round(s.grossCollectedRevenue)),
        commission: Math.round(s.totalPlatformCommission),
        color: PIE_COLORS[i % PIE_COLORS.length],
      }));
  }, [storeSummaries]);

  // Active Categories Breakdown (only categories with products, sorted highest first!)
  const categoryBarData = useMemo(() => {
    return categories
      .map((c) => {
        const catProds = products.filter((p) => p.categorySlug === c.slug);
        return {
          name: c.name.length > 14 ? `${c.name.slice(0, 12)}…` : c.name,
          fullName: c.name,
          products: catProds.length,
          stock: catProds.reduce((s, p) => s + p.stock, 0),
        };
      })
      .filter((c) => c.products > 0)
      .sort((a, b) => b.products - a.products);
  }, [categories, products]);

  const totalOrderItemsCount = evaluations.length;

  return (
    <div className="space-y-6">
      {/* Live Command Action Pulse Banner */}
      <div className="rounded-3xl shodepso-hero-bg text-white p-5 sm:p-6 border border-[#22A8E3]/30 shadow-lg relative overflow-hidden">
        <div className="pointer-events-none absolute -right-16 -top-16 w-60 h-60 rounded-full bg-[#22A8E3]/20 blur-3xl" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#22A8E3]/20 border border-[#38BDF8]/35 text-[#38BDF8] text-[10px] font-extrabold uppercase tracking-wider">
              <ShieldCheck className="w-3 h-3" /> Real-Time Marketplace Pulse
            </span>
            <h2 className="text-lg sm:text-xl font-extrabold mt-1.5">
              Executive Overview &amp; Live Operational Health
            </h2>
            <p className="text-xs text-sky-100/75 mt-0.5">
              Synced 100% live with Supabase Ledger, {holdDays}-Day Escrow Engine
              &amp; Cloudflare R2 Media
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate("payouts")}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5 text-[#38BDF8]" />
              Approvals ({pendingBankSlips + pendingCodCount})
            </button>
            <button
              type="button"
              onClick={() => onNavigate("returns")}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              Open Returns ({openReturnsCount})
            </button>
            <button
              type="button"
              onClick={() => onNavigate("vendors")}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-emerald-300" />
              KYC Pending ({pendingVendors})
            </button>
            {adminUnreadCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("complaints")}
                className="px-3 py-2 rounded-xl bg-rose-500/30 hover:bg-rose-500/50 border border-rose-400/40 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-200" />
                {adminUnreadCount} Unread Chat
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 6 Synchronized Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Collected Platform GMV
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(kpis.grossCollected)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            <strong>{orders.length}</strong> total order(s) •{" "}
            <strong>{kpis.unitsSold}</strong> verified unit(s) sold
          </p>
        </div>

        <div className="rounded-3xl bg-[#091322] text-white border border-[#22A8E3]/30 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-200">
              Total SHODEPSO Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#22A8E3]/20 text-[#38BDF8] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#38BDF8] mt-2 tabular-nums">
            {formatLKR(kpis.totalComm)}
          </p>
          <p className="text-[11px] text-sky-100/80 mt-1">
            Sales Comm: <strong>{formatLKR(kpis.salesComm)}</strong> • Return
            Fees: <strong className="text-emerald-300">{formatLKR(kpis.returnComm)}</strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Escrow &amp; Store Payouts
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(kpis.inEscrow)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Released Payable:{" "}
            <strong className="text-emerald-700">
              {formatLKR(kpis.availablePayable)}
            </strong>{" "}
            • {pendingPayoutsCount} payout req
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Verified Ecosystem
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#0E89C2] flex items-center justify-center">
              <Store className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {approvedVendors} Stores • {activeProducts} Items
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingVendors} pending KYC • {pendingProducts} awaiting product
            review
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Fulfillment Completion Rate
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums">
              {kpis.fulfillmentRate}%
            </p>
            <span className="text-[11px] font-bold text-slate-400">
              ({kpis.deliveredItems}/{kpis.totalNonCancelledItems} delivered)
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-2 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${kpis.fulfillmentRate}%` }}
            />
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-rose-200/70 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Refunds &amp; Return Activity
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 mt-2 tabular-nums">
            {formatLKR(kpis.refunds)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {openReturnsCount} open return(s) •{" "}
            <strong className="text-emerald-700">
              {formatLKR(kpis.returnComm)}
            </strong>{" "}
            5% retained fee
          </p>
        </div>
      </div>

      {/* ROW 1 CHARTS: Chronological Revenue/Commission Composed Chart + Order Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
                Live Daily GMV vs. SHODEPSO Commission
              </h3>
              <p className="text-xs text-slate-500">
                Chronological verified sales, net seller profit &amp; platform
                earnings
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("payouts")}
              className="text-xs font-extrabold text-[#0E89C2] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Full Finance <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-68">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={timelineData}>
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
                  name="Collected Gross"
                  fill="#22A8E3"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="commission"
                  name="SHODEPSO Comm"
                  fill="#091322"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={38}
                />
                <Line
                  type="monotone"
                  dataKey="sellerProfit"
                  name="Seller Net"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Order Fulfillment Status Donut Chart */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
              Order Status Distribution
            </h3>
            <p className="text-xs text-slate-500">
              Live breakdown across {totalOrderItemsCount} order item(s)
            </p>
          </div>

          {orderStatusPie.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No orders recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3 mt-2">
              <div className="h-52 relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={orderStatusPie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {orderStatusPie.map((entry) => (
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
                  <span className="text-xl font-extrabold text-[#091322]">
                    {totalOrderItemsCount}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                    Items
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {orderStatusPie.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="inline-flex items-center gap-2 font-bold text-slate-700">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-extrabold text-[#091322] tabular-nums">
                      {entry.value}{" "}
                      <span className="text-[10px] text-slate-400 font-semibold">
                        (
                        {Math.round(
                          (entry.value / Math.max(1, totalOrderItemsCount)) *
                            100
                        )}
                        %)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ROW 2 CHARTS: Payment Channel Donut + Store Share Donut + Active Categories Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Payment Channel Donut */}
        <div className="lg:col-span-4 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#091322]">
              Payment Channel Share
            </h3>
            <p className="text-[11px] text-slate-500">
              COD vs. Bank Transfer vs. Card
            </p>
          </div>
          {paymentPie.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No payment data yet.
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
                        {ch.label}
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

        {/* Store Revenue Share Donut */}
        <div className="lg:col-span-4 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#091322]">
              Store Revenue Share
            </h3>
            <p className="text-[11px] text-slate-500">
              Collected GMV contribution by vendor
            </p>
          </div>
          {storeSharePie.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No store sales yet.
            </div>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={storeSharePie}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {storeSharePie.map((entry) => (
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
                {storeSummaries.slice(0, 4).map((st, idx) => (
                  <div
                    key={st.vendorId}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-bold text-slate-700 truncate max-w-[140px]">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{
                          backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                        }}
                      />
                      <span className="truncate">{st.storeName}</span>
                    </span>
                    <span className="font-extrabold text-[#091322] tabular-nums">
                      {formatLKR(st.grossCollectedRevenue)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Active Categories Product Distribution */}
        <div className="lg:col-span-4 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-[#091322]">
              Active Catalog by Category
            </h3>
            <p className="text-[11px] text-slate-500">
              {products.length} total product(s) across {categoryBarData.length}{" "}
              active categories
            </p>
          </div>
          {categoryBarData.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs text-slate-400">
              No products published yet.
            </div>
          ) : (
            <div className="h-56 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryBarData}
                  layout="vertical"
                  margin={{ left: 6, right: 14 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    formatter={(val: number) => [`${val} products`, "Catalog"]}
                  />
                  <Bar
                    dataKey="products"
                    fill="#22A8E3"
                    radius={[0, 8, 8, 0]}
                    barSize={18}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ROW 3: TOP PRODUCTS LEADERBOARD + RECENT LIVE ORDERS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Earning Products */}
        <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#22A8E3]" />
              Top Earning Products
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("payouts")}
              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
            >
              All Commissions →
            </button>
          </div>
          {productCommissions.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No verified product sales yet.
            </p>
          ) : (
            <div className="space-y-3">
              {productCommissions.slice(0, 5).map((p) => (
                <div
                  key={p.productKey}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#F9FCFE] border border-slate-100"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={p.productImage}
                      alt={p.productTitle}
                      className="w-10 h-10 rounded-xl object-cover bg-white border border-slate-100 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#091322] truncate">
                        {p.productTitle}
                      </p>
                      <p className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                        {p.vendorName}
                        <BadgeCheck className="w-3 h-3 text-[#22A8E3]" /> •{" "}
                        {p.unitsSold} sold
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-[#091322] tabular-nums">
                      {formatLKR(p.collectedGross)}
                    </p>
                    <p className="text-[10px] font-extrabold text-[#0E89C2] tabular-nums">
                      Comm: {formatLKR(p.totalCommission)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Recent Orders */}
        <div className="lg:col-span-6 rounded-3xl bg-white border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-extrabold text-[#091322] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#22A8E3]" />
              Recent Marketplace Orders
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
            >
              Manage Orders →
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No orders placed yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {orders.slice(0, 5).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#F9FCFE] border border-slate-100"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold text-[#091322]">
                        {o.orderNumber}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[9px] font-extrabold uppercase">
                        {o.paymentMethod.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {o.customerName} • {o.items.length} item(s) •{" "}
                      {String(o.createdAt).slice(0, 10)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-[#091322] tabular-nums">
                      {formatLKR(o.total)}
                    </p>
                    <span
                      className={cn(
                        "text-[10px] font-extrabold uppercase",
                        o.paymentStatus === "paid"
                          ? "text-emerald-600"
                          : o.paymentStatus === "rejected"
                          ? "text-rose-600"
                          : "text-amber-600"
                      )}
                    >
                      {o.paymentStatus.replace("_", " ")}
                    </span>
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
