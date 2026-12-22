"use client";

import React, { useMemo, useState } from "react";
import {
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Lock,
  Package,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  buildDailyFinanceSeries,
  buildPaymentChannelSummaries,
  buildProductCommissionBreakdown,
  buildStoreFinanceSummaries,
  DatePreset,
  evaluateOrderItemsFinance,
  exportFinanceCsv,
  getDateRangeBounds,
  isTimestampInRange,
} from "@/lib/finance";
import { PaymentMethod, Vendor } from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

type SellerFinanceTab = "overview" | "products" | "escrow" | "withdraw";

export function SellerFinanceDashboard({ vendor }: { vendor: Vendor }) {
  const {
    settings,
    vendors,
    orders,
    payouts,
    returnRequests,
    requestPayout,
  } = useMarketplace();

  const holdDays = settings.escrowHoldDays ?? 7;
  const returnShare = settings.returnCommissionShare ?? 50;

  const [subTab, setSubTab] = useState<SellerFinanceTab>("overview");
  const [preset, setPreset] = useState<DatePreset>("30d");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>("all");
  const [escrowPage, setEscrowPage] = useState(1);
  const [payoutsPage, setPayoutsPage] = useState(1);
  const PAGE_SIZE = 8;

  // Withdraw form state
  const [payoutAmount, setPayoutAmount] = useState("");
  const [bankName, setBankName] = useState("Commercial Bank of Ceylon");
  const [accNumber, setAccNumber] = useState("");
  const [accHolder, setAccHolder] = useState(vendor.storeName);
  const [submittingPayout, setSubmittingPayout] = useState(false);

  const bounds = useMemo(
    () => getDateRangeBounds({ preset, fromDate, toDate }),
    [preset, fromDate, toDate]
  );

  const allStoreEvaluations = useMemo(() => {
    const all = evaluateOrderItemsFinance(
      orders,
      returnRequests,
      holdDays,
      returnShare
    );
    return all.filter((e) => e.item.vendorId === vendor.id);
  }, [orders, returnRequests, holdDays, returnShare, vendor.id]);

  const filteredEvaluations = useMemo(() => {
    return allStoreEvaluations.filter((e) => {
      if (methodFilter !== "all" && e.order.paymentMethod !== methodFilter)
        return false;
      const refDate = e.order.paymentVerifiedAt || e.order.createdAt;
      return isTimestampInRange(refDate, bounds);
    });
  }, [allStoreEvaluations, methodFilter, bounds]);

  const storeSummary = useMemo(() => {
    const list = buildStoreFinanceSummaries({
      vendors: [vendor],
      allEvaluations: allStoreEvaluations,
      filteredEvaluations,
      payouts,
    });
    return list[0];
  }, [vendor, allStoreEvaluations, filteredEvaluations, payouts]);

  const dailySeries = useMemo(
    () => buildDailyFinanceSeries(filteredEvaluations),
    [filteredEvaluations]
  );

  const channelSummaries = useMemo(
    () => buildPaymentChannelSummaries(filteredEvaluations),
    [filteredEvaluations]
  );

  const productRows = useMemo(
    () => buildProductCommissionBreakdown(filteredEvaluations, vendors),
    [filteredEvaluations, vendors]
  );

  const escrowRows = useMemo(
    () =>
      allStoreEvaluations
        .filter((e) => !e.isCancelled)
        .sort(
          (a, b) =>
            new Date(b.order.createdAt).getTime() -
            new Date(a.order.createdAt).getTime()
        ),
    [allStoreEvaluations]
  );

  const vendorPayouts = useMemo(
    () => payouts.filter((p) => p.vendorId === vendor.id),
    [payouts, vendor.id]
  );

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingPayout) return;
    const amt = Number(payoutAmount) || 0;
    setSubmittingPayout(true);
    const ok = await requestPayout({
      vendorId: vendor.id,
      amount: amt,
      bankName,
      accountNumber: accNumber,
      accountHolder: accHolder || vendor.storeName,
    });
    setSubmittingPayout(false);
    if (ok) {
      setPayoutAmount("");
    }
  };

  const handleExportCsv = () => {
    exportFinanceCsv(
      `${vendor.slug}-earnings-${preset}.csv`,
      [
        "Product",
        "Units Sold",
        "Gross Collected (LKR)",
        "Commission %",
        "Normal Commission (LKR)",
        "Return 5% Fee (LKR)",
        "Net Store Profit (LKR)",
      ],
      productRows.map((r) => [
        r.productTitle,
        r.unitsSold,
        r.collectedGross,
        r.avgCommissionRate,
        r.normalCommission,
        r.returnRetentionCommission,
        r.netSellerProfit,
      ])
    );
  };

  if (!storeSummary) return null;

  return (
    <div className="space-y-6">
      {/* Top Filter Bar */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#091322] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#22A8E3]" />
              {vendor.storeName} — Earnings, Profit &amp; {holdDays}-Day Escrow
            </h2>
            <p className="text-xs text-slate-500">
              Store Commission Tier: <strong>{vendor.commissionRate}%</strong> •
              Earnings unlock {holdDays} days after delivery &amp; Admin payment
              verification
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold cursor-pointer w-fit transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Statement CSV
          </button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["today", "Today"],
                ["7d", "7 Days"],
                ["30d", "30 Days"],
                ["month", "This Month"],
                ["all", "All Time"],
                ["custom", "Custom"],
              ] as [DatePreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreset(key)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition-all",
                  preset === key
                    ? "bg-[#091322] text-white shadow-xs"
                    : "bg-[#F4FAFE] text-slate-600 hover:text-[#091322]"
                )}
              >
                {label}
              </button>
            ))}

            {preset === "custom" && (
              <div className="flex items-center gap-1.5 ml-1">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-2.5 py-1 text-[11px] font-bold"
                />
                <span className="text-[11px] text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-2.5 py-1 text-[11px] font-bold"
                />
              </div>
            )}
          </div>

          <select
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter(e.target.value as "all" | PaymentMethod)
            }
            className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-1.5 text-xs font-bold text-[#091322] w-fit"
          >
            <option value="all">All Payment Channels</option>
            <option value="cod">Cash on Delivery (COD)</option>
            <option value="bank_transfer">Bank Transfer (Slip)</option>
            <option value="card">Card Payment</option>
          </select>
        </div>
      </div>

      {/* 5 Wallet & Profit KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">
              Gross Collected Sales
            </span>
            <TrendingUp className="w-4 h-4 text-[#22A8E3]" />
          </div>
          <p className="text-xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(storeSummary.grossCollectedRevenue)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            {storeSummary.unitsSold} unit(s) • Pending COD/Bank:{" "}
            <strong>
              {formatLKR(
                storeSummary.pendingCodRevenue + storeSummary.awaitingBankRevenue
              )}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">
              SHODEPSO Commission
            </span>
            <ShieldCheck className="w-4 h-4 text-[#0E89C2]" />
          </div>
          <p className="text-xl font-extrabold text-[#0E89C2] mt-2 tabular-nums">
            {formatLKR(storeSummary.totalPlatformCommission)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            Sales: {formatLKR(storeSummary.normalCommission)} • Return Fee:{" "}
            <strong className="text-rose-600">
              {formatLKR(storeSummary.returnRetentionCommission)}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">
              Net Store Profit
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(storeSummary.netSellerProfit)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            After commission &amp; return fees
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-amber-200/80 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500">
              In {holdDays}-Day Escrow Hold
            </span>
            <Lock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatLKR(storeSummary.netEscrowBalance)}
          </p>
          <p className="text-[10px] text-slate-500 mt-1">
            {storeSummary.unabsorbedReturnFees > 0
              ? `Gross ${formatLKR(storeSummary.inEscrowBalance)} − ${formatLKR(storeSummary.unabsorbedReturnFees)} return fees`
              : `In Transit: ${formatLKR(storeSummary.inTransitBalance)} • Frozen: ${formatLKR(storeSummary.returnFrozenBalance)}`}
          </p>
        </div>

        <div className="rounded-3xl bg-[#091322] text-white border border-[#22A8E3]/35 p-4 sm:p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-200">
              Available to Withdraw
            </span>
            <Wallet className="w-4 h-4 text-[#38BDF8]" />
          </div>
          <p className="text-xl font-extrabold text-[#38BDF8] mt-2 tabular-nums">
            {formatLKR(storeSummary.availableToWithdraw)}
          </p>
          <p className="text-[10px] text-sky-100/80 mt-1">
            Paid Out: {formatLKR(storeSummary.paidOutTotal)}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            ["overview", "Profit Charts & Channels"],
            ["products", `Product Earnings (${productRows.length})`],
            ["escrow", `${holdDays}-Day Escrow Schedule (${escrowRows.length})`],
            ["withdraw", `Withdraw & Payouts (${vendorPayouts.length})`],
          ] as [SellerFinanceTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={cn(
              "px-4 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 transition-all",
              subTab === id
                ? "shodepso-cyan-gradient text-white shadow-md shadow-[#22A8E3]/25"
                : "bg-white border border-slate-200 text-slate-600 hover:border-[#22A8E3]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: PROFIT CHARTS & PAYMENT CHANNELS */}
      {subTab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm">
            <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2 mb-4">
              <Calendar className="w-4 h-4 text-[#22A8E3]" />
              Date-Wise Revenue, Net Profit &amp; Commission
            </h3>
            {dailySeries.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-slate-400 bg-[#F9FCFE] rounded-2xl border border-dashed border-slate-200">
                No verified payments in this date range yet.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <defs>
                      <linearGradient id="selGross" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22A8E3" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#22A8E3" stopOpacity={0} />
                      </linearGradient>
                    </defs>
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
                    <Area
                      type="monotone"
                      dataKey="grossRevenue"
                      name="Gross Sales"
                      stroke="#22A8E3"
                      strokeWidth={2.5}
                      fill="url(#selGross)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sellerProfit"
                      name="Your Net Profit"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      fillOpacity={0}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalCommission"
                      name="SHODEPSO Commission"
                      stroke="#091322"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-3">
            <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
              Sales by Payment Channel
            </h3>
            {channelSummaries.map((ch) => {
              const Icon =
                ch.method === "cod"
                  ? Banknote
                  : ch.method === "bank_transfer"
                  ? Building2
                  : CreditCard;
              return (
                <div
                  key={ch.method}
                  className="rounded-2xl bg-[#F7FBFE] border border-slate-200/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#091322] inline-flex items-center gap-1.5">
                      <Icon className="w-4 h-4 text-[#22A8E3]" />
                      {ch.label}
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {ch.orderCount} order(s)
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Verified / Paid:</span>
                    <strong className="text-emerald-700 tabular-nums">
                      {formatLKR(ch.collectedAmount)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Pending Admin Verify:</span>
                    <strong className="text-amber-700 tabular-nums">
                      {formatLKR(ch.pendingAmount)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PRODUCT-WISE EARNINGS & COMMISSION */}
      {subTab === "products" && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
              <Package className="w-4 h-4 text-[#22A8E3]" />
              Product-Wise Revenue, Commission &amp; Net Profit (
              {productRows.length})
            </h3>
          </div>
          {productRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No verified product earnings in this date range yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-3 py-3.5 text-right">Units</th>
                    <th className="px-3 py-3.5 text-right">Gross Sales</th>
                    <th className="px-3 py-3.5 text-right">Comm %</th>
                    <th className="px-3 py-3.5 text-right">SHODEPSO Comm</th>
                    <th className="px-3 py-3.5 text-right">Return 5% Fee</th>
                    <th className="px-5 py-3.5 text-right">Your Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {productRows.map((row) => (
                    <tr key={row.productKey} className="hover:bg-[#F9FCFE]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5 max-w-xs">
                          <img
                            src={row.productImage}
                            alt={row.productTitle}
                            className="w-9 h-9 rounded-xl object-cover bg-[#F4FAFE] shrink-0"
                          />
                          <span className="font-bold text-[#091322] line-clamp-1">
                            {row.productTitle}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-bold tabular-nums">
                        {row.unitsSold}
                      </td>
                      <td className="px-3 py-3.5 text-right font-extrabold text-[#091322] tabular-nums">
                        {formatLKR(row.collectedGross)}
                      </td>
                      <td className="px-3 py-3.5 text-right text-slate-500 font-bold">
                        {row.avgCommissionRate}%
                      </td>
                      <td className="px-3 py-3.5 text-right font-bold text-[#0E89C2] tabular-nums">
                        {formatLKR(row.normalCommission)}
                      </td>
                      <td className="px-3 py-3.5 text-right font-bold text-rose-600 tabular-nums">
                        {formatLKR(row.returnRetentionCommission)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-emerald-700 tabular-nums">
                        {formatLKR(row.netSellerProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: 7-DAY ESCROW RELEASE SCHEDULE */}
      {subTab === "escrow" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#22A8E3]" />
                Order Settlement &amp; {holdDays}-Day Escrow Schedule
              </h3>
              <p className="text-xs text-slate-500">
                Track when each order&apos;s earnings unlock into your
                Available Payout balance (Admin verifies COD/Bank Slips first)
              </p>
            </div>
            {escrowRows.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No active order items yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3.5">Order / Product</th>
                      <th className="px-3 py-3.5">Payment</th>
                      <th className="px-3 py-3.5 text-right">Gross</th>
                      <th className="px-3 py-3.5 text-right">Commission</th>
                      <th className="px-3 py-3.5 text-right">Your Earning</th>
                      <th className="px-5 py-3.5 text-right">
                        Settlement Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {escrowRows
                      .slice(
                        (escrowPage - 1) * PAGE_SIZE,
                        escrowPage * PAGE_SIZE
                      )
                      .map((ev) => (
                        <tr key={ev.item.id} className="hover:bg-[#F9FCFE]">
                          <td className="px-5 py-3.5">
                            <p className="font-extrabold text-[#0E89C2]">
                              {ev.order.orderNumber}
                            </p>
                            <p className="font-bold text-[#091322] line-clamp-1 max-w-xs">
                              {ev.item.productTitle} × {ev.item.quantity}
                            </p>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="uppercase text-[10px] font-extrabold text-[#091322] block">
                              {ev.order.paymentMethod.replace("_", " ")}
                            </span>
                            <span
                              className={cn(
                                "text-[10px] font-bold uppercase",
                                ev.isPaymentPaid
                                  ? "text-emerald-600"
                                  : ev.isBankRejected
                                  ? "text-rose-600"
                                  : "text-amber-600"
                              )}
                            >
                              {ev.order.paymentStatus.replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold tabular-nums">
                            {formatLKR(ev.grossAmount)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold text-[#0E89C2] tabular-nums">
                            {ev.isRefunded
                              ? `${formatLKR(ev.returnCommissionAmount)} (${ev.returnCommissionRate}% ret)`
                              : formatLKR(ev.item.commissionAmount)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-extrabold tabular-nums">
                            {ev.isRefunded ? (
                              <span className="text-rose-600">
                                -{formatLKR(ev.returnCommissionAmount)}
                              </span>
                            ) : (
                              <span className="text-emerald-700">
                                {formatLKR(ev.item.vendorEarning)}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            {ev.settlementState === "released" && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-extrabold">
                                ✓ Released (Withdrawable)
                              </span>
                            )}
                            {ev.settlementState === "in_escrow" && (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-[10px] font-extrabold">
                                🔒 Escrow ({ev.daysLeftInEscrow}d left •{" "}
                                {ev.escrowReleaseDate
                                  ?.toISOString()
                                  .slice(0, 10)}
                                )
                              </span>
                            )}
                            {ev.settlementState === "in_transit" && (
                              <span className="px-2.5 py-1 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold">
                                Paid • Awaiting Delivery
                              </span>
                            )}
                            {ev.settlementState === "pending_payment" && (
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold">
                                {ev.isCodPendingCollection
                                  ? "Awaiting Admin COD Collection"
                                  : "Awaiting Admin Slip Approval"}
                              </span>
                            )}
                            {ev.settlementState === "return_frozen" && (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold">
                                ⚠ Frozen (Return Open)
                              </span>
                            )}
                            {ev.settlementState === "refunded" && (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold">
                                Refunded (-{ev.returnCommissionRate}% Fee)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <Pagination
            currentPage={escrowPage}
            totalItems={escrowRows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setEscrowPage}
            itemLabel="items"
          />
        </div>
      )}

      {/* SUB-TAB 4: WITHDRAW FORM & PAYOUT HISTORY */}
      {subTab === "withdraw" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322]">
                Request Bank Payout
              </h3>
              {storeSummary.availableToWithdraw >= 500 && (
                <button
                  type="button"
                  onClick={() =>
                    setPayoutAmount(
                      String(Math.floor(storeSummary.availableToWithdraw))
                    )
                  }
                  className="text-[11px] font-extrabold text-[#0E89C2] hover:underline cursor-pointer"
                >
                  Use Max ({formatLKR(storeSummary.availableToWithdraw)})
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Available to Withdraw:</span>
                <strong className="text-emerald-700 tabular-nums">
                  {formatLKR(storeSummary.availableToWithdraw)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">
                  Locked in {holdDays}-Day Escrow (Net):
                </span>
                <strong className="text-amber-700 tabular-nums">
                  {formatLKR(storeSummary.netEscrowBalance)}
                </strong>
              </div>
              {storeSummary.unabsorbedReturnFees > 0 && (
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">
                    Return Fees Deducted on Release:
                  </span>
                  <span className="font-bold text-rose-600 tabular-nums">
                    − {formatLKR(storeSummary.unabsorbedReturnFees)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">Pending Payout Requests:</span>
                <strong className="text-[#091322] tabular-nums">
                  {formatLKR(storeSummary.pendingPayoutTotal)}
                </strong>
              </div>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Amount (LKR — Min Rs. 500)
                </label>
                <input
                  required
                  type="number"
                  min={500}
                  max={Math.max(500, Math.floor(storeSummary.availableToWithdraw))}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  placeholder="Enter amount to withdraw"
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
                  <option>People&apos;s Bank</option>
                  <option>Nations Trust Bank (NTB)</option>
                  <option>Seylan Bank</option>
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
                  placeholder="e.g., 8001234567"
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
                disabled={
                  submittingPayout || storeSummary.availableToWithdraw < 500
                }
                className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {submittingPayout
                  ? "Verifying Available Balance..."
                  : storeSummary.availableToWithdraw < 500
                  ? "Minimum Rs. 500 Released Balance Required"
                  : "Submit Payout Request"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm">
              <h3 className="text-base font-extrabold text-[#091322] mb-4">
                Payout History ({vendorPayouts.length})
              </h3>
              <div className="space-y-3">
                {vendorPayouts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No payouts requested yet.
                  </p>
                ) : (
                  vendorPayouts
                    .slice(
                      (payoutsPage - 1) * PAGE_SIZE,
                      payoutsPage * PAGE_SIZE
                    )
                    .map((pay) => (
                      <div
                        key={pay.id}
                        className="p-4 rounded-2xl border border-slate-100 bg-[#F9FCFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-extrabold text-[#091322] tabular-nums">
                            {formatLKR(pay.amount)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {pay.bankName} • {pay.accountNumber} • Requested{" "}
                            {pay.requestedAt}
                          </p>
                          {pay.referenceNo && (
                            <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                              Admin Transfer Ref: {pay.referenceNo}
                              {pay.paidAt ? ` • Paid ${pay.paidAt}` : ""}
                            </p>
                          )}
                        </div>
                        <span
                          className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-extrabold uppercase w-fit",
                            pay.status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : pay.status === "processing"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-[#EFF8FD] text-[#0E89C2]"
                          )}
                        >
                          {pay.status}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>

            <Pagination
              currentPage={payoutsPage}
              totalItems={vendorPayouts.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPayoutsPage}
              itemLabel="payouts"
            />
          </div>
        </div>
      )}
    </div>
  );
}
