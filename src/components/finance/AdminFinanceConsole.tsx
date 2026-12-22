"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Banknote,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Lock,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CustomSelect } from "@/components/ui/CustomSelect";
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
import { Order, PaymentMethod, PayoutRequest } from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

type FinanceSubTab =
  | "charts"
  | "approvals"
  | "stores"
  | "escrow"
  | "products"
  | "payouts"
  | "ledger";

type ApprovalQueueTab =
  | "bank_pending"
  | "cod_pending"
  | "card"
  | "verified"
  | "rejected";

export function AdminFinanceConsole() {
  const {
    settings,
    vendors,
    orders,
    payouts,
    returnRequests,
    financialLedger,
    getVendorById,
    verifyOrderPayment,
    updatePayoutStatus,
    refreshData,
    refreshFinancialLedger,
  } = useMarketplace();

  const holdDays = settings.escrowHoldDays ?? 7;
  const returnShare = settings.returnCommissionShare ?? 50;

  // Global Filters
  const [subTab, setSubTab] = useState<FinanceSubTab>("charts");
  const [preset, setPreset] = useState<DatePreset>("30d");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>("all");
  const [refreshing, setRefreshing] = useState(false);

  // Sub-tab specific states
  const [approvalQueue, setApprovalQueue] =
    useState<ApprovalQueueTab>("bank_pending");
  const [productSearch, setProductSearch] = useState("");
  const [productsPage, setProductsPage] = useState(1);
  const [escrowPage, setEscrowPage] = useState(1);
  const [payoutsPage, setPayoutsPage] = useState(1);
  const [ledgerPage, setLedgerPage] = useState(1);
  const PAGE_SIZE = 8;

  // Modals
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [verifyModal, setVerifyModal] = useState<{
    order: Order;
    mode: "approve_bank" | "reject_bank" | "collect_cod";
  } | null>(null);
  const [verifyRef, setVerifyRef] = useState("");
  const [verifyAmount, setVerifyAmount] = useState("");
  const [verifyReason, setVerifyReason] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);

  const [payoutModal, setPayoutModal] = useState<PayoutRequest | null>(null);
  const [payoutRef, setPayoutRef] = useState("");
  const [payoutBusy, setPayoutBusy] = useState(false);

  const bounds = useMemo(
    () => getDateRangeBounds({ preset, fromDate, toDate }),
    [preset, fromDate, toDate]
  );

  // Full lifetime evaluations (needed for true 7-day escrow & withdrawable balance)
  const allEvaluations = useMemo(
    () =>
      evaluateOrderItemsFinance(orders, returnRequests, holdDays, returnShare),
    [orders, returnRequests, holdDays, returnShare]
  );

  // Period + Store + Payment Method filtered evaluations
  const filteredEvaluations = useMemo(() => {
    return allEvaluations.filter((e) => {
      if (storeFilter !== "all" && e.item.vendorId !== storeFilter) return false;
      if (methodFilter !== "all" && e.order.paymentMethod !== methodFilter)
        return false;
      const refDate = e.order.paymentVerifiedAt || e.order.createdAt;
      if (!isTimestampInRange(refDate, bounds)) return false;
      return true;
    });
  }, [allEvaluations, storeFilter, methodFilter, bounds]);

  // Store-wise summaries
  const storeSummaries = useMemo(() => {
    const targetVendors =
      storeFilter === "all"
        ? vendors
        : vendors.filter((v) => v.id === storeFilter);
    return buildStoreFinanceSummaries({
      vendors: targetVendors,
      allEvaluations,
      filteredEvaluations,
      payouts,
    });
  }, [vendors, storeFilter, allEvaluations, filteredEvaluations, payouts]);

  // Product-wise commission rows
  const productRows = useMemo(() => {
    const raw = buildProductCommissionBreakdown(filteredEvaluations, vendors);
    const q = productSearch.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (r) =>
        r.productTitle.toLowerCase().includes(q) ||
        r.vendorName.toLowerCase().includes(q)
    );
  }, [filteredEvaluations, vendors, productSearch]);

  // Date-wise chart series
  const dailySeries = useMemo(
    () => buildDailyFinanceSeries(filteredEvaluations),
    [filteredEvaluations]
  );

  // Payment channel split
  const channelSummaries = useMemo(
    () => buildPaymentChannelSummaries(filteredEvaluations),
    [filteredEvaluations]
  );

  // Headline KPIs
  const kpis = useMemo(() => {
    let grossCollected = 0;
    let normalCommission = 0;
    let returnCommission = 0;
    let refundsIssued = 0;
    let pendingCod = 0;
    let awaitingBank = 0;
    let unitsSold = 0;

    for (const e of filteredEvaluations) {
      if (e.isCancelled) continue;
      if (e.isRefunded) {
        refundsIssued += e.grossAmount;
        returnCommission += e.returnCommissionAmount;
      } else if (e.isPaymentPaid) {
        grossCollected += e.grossAmount;
        normalCommission += e.item.commissionAmount;
        unitsSold += e.item.quantity;
      } else if (e.isCodPendingCollection) {
        pendingCod += e.grossAmount;
      } else if (e.isBankAwaitingApproval) {
        awaitingBank += e.grossAmount;
      }
    }

    const inEscrowTotal = storeSummaries.reduce(
      (s, st) => s + st.netEscrowBalance,
      0
    );
    const inTransitTotal = storeSummaries.reduce(
      (s, st) => s + st.inTransitBalance,
      0
    );
    const returnFrozenTotal = storeSummaries.reduce(
      (s, st) => s + st.returnFrozenBalance,
      0
    );
    const availablePayable = storeSummaries.reduce(
      (s, st) => s + st.availableToWithdraw,
      0
    );
    const pendingPayoutReqTotal = storeSummaries.reduce(
      (s, st) => s + st.pendingPayoutTotal,
      0
    );

    return {
      grossCollected,
      normalCommission,
      returnCommission,
      totalCommission: normalCommission + returnCommission,
      refundsIssued,
      pendingCod,
      awaitingBank,
      unitsSold,
      inEscrowTotal,
      inTransitTotal,
      returnFrozenTotal,
      availablePayable,
      pendingPayoutReqTotal,
    };
  }, [filteredEvaluations, storeSummaries]);

  const escrowAuditItems = useMemo(() => {
    return allEvaluations
      .filter((e) => {
        if (e.isCancelled) return false;
        if (storeFilter !== "all" && e.item.vendorId !== storeFilter)
          return false;
        if (methodFilter !== "all" && e.order.paymentMethod !== methodFilter)
          return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.order.createdAt).getTime() -
          new Date(a.order.createdAt).getTime()
      );
  }, [allEvaluations, storeFilter, methodFilter]);

  // Payment Approvals Queues (scoped by store filter only — always show pending items regardless of date preset so Admin never misses a pending slip or COD!)
  const scopedOrders = useMemo(() => {
    return orders.filter((o) => {
      if (
        storeFilter !== "all" &&
        !o.items.some((i) => i.vendorId === storeFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, storeFilter]);

  const bankPendingOrders = useMemo(
    () =>
      scopedOrders.filter(
        (o) =>
          o.paymentMethod === "bank_transfer" &&
          (o.paymentStatus === "awaiting_verification" ||
            o.paymentStatus === "pending") &&
          o.items.some((i) => i.status !== "cancelled")
      ),
    [scopedOrders]
  );

  const codPendingOrders = useMemo(
    () =>
      scopedOrders.filter(
        (o) =>
          o.paymentMethod === "cod" &&
          o.paymentStatus !== "paid" &&
          o.items.some((i) => i.status !== "cancelled")
      ),
    [scopedOrders]
  );

  const cardOrders = useMemo(
    () => scopedOrders.filter((o) => o.paymentMethod === "card"),
    [scopedOrders]
  );

  const verifiedPaidOrders = useMemo(
    () => scopedOrders.filter((o) => o.paymentStatus === "paid"),
    [scopedOrders]
  );

  const rejectedBankOrders = useMemo(
    () => scopedOrders.filter((o) => o.paymentStatus === "rejected"),
    [scopedOrders]
  );

  const totalActionableApprovals =
    bankPendingOrders.length + codPendingOrders.length;

  const filteredPayouts = useMemo(
    () =>
      storeFilter === "all"
        ? payouts
        : payouts.filter((p) => p.vendorId === storeFilter),
    [payouts, storeFilter]
  );

  const filteredLedger = useMemo(() => {
    return financialLedger.filter((entry) => {
      if (storeFilter !== "all" && entry.vendorId !== storeFilter) return false;
      if (methodFilter !== "all" && entry.paymentMethod !== methodFilter)
        return false;
      if (!isTimestampInRange(entry.createdAt, bounds)) return false;
      return true;
    });
  }, [financialLedger, storeFilter, methodFilter, bounds]);

  const handleExportReport = () => {
    if (subTab === "products") {
      exportFinanceCsv(
        `shodepso-product-commissions-${preset}.csv`,
        [
          "Product",
          "Store",
          "Units Sold",
          "Collected Gross (LKR)",
          "Comm Rate (%)",
          "Normal Commission (LKR)",
          "Return Commission (LKR)",
          "Total Commission (LKR)",
          "Refunds (LKR)",
          "Net Seller Profit (LKR)",
        ],
        productRows.map((r) => [
          r.productTitle,
          r.vendorName,
          r.unitsSold,
          r.collectedGross,
          r.avgCommissionRate,
          r.normalCommission,
          r.returnRetentionCommission,
          r.totalCommission,
          r.refundsIssued,
          r.netSellerProfit,
        ])
      );
      return;
    }

    exportFinanceCsv(
      `shodepso-store-finance-${preset}.csv`,
      [
        "Store",
        "Comm Rate (%)",
        "Orders",
        "Units Sold",
        "Collected Gross (LKR)",
        "Pending COD (LKR)",
        "Awaiting Bank Slip (LKR)",
        "Normal Commission (LKR)",
        "Return Retention Comm (LKR)",
        "Total SHODEPSO Commission (LKR)",
        "Refunds (LKR)",
        "Net Seller Profit (LKR)",
        "In 7-Day Escrow (LKR)",
        "Available Payout (LKR)",
        "Paid Out (LKR)",
      ],
      storeSummaries.map((s) => [
        s.storeName,
        s.commissionRate,
        s.orderCount,
        s.unitsSold,
        s.grossCollectedRevenue,
        s.pendingCodRevenue,
        s.awaitingBankRevenue,
        s.normalCommission,
        s.returnRetentionCommission,
        s.totalPlatformCommission,
        s.refundsIssued,
        s.netSellerProfit,
        s.inEscrowBalance,
        s.availableToWithdraw,
        s.paidOutTotal,
      ])
    );
  };

  const handleConfirmVerifyModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyModal || verifyBusy) return;
    setVerifyBusy(true);
    const { order, mode } = verifyModal;
    const ok = await verifyOrderPayment(order.id, {
      decision: mode === "reject_bank" ? "reject" : "approve",
      paymentRef: verifyRef,
      rejectionReason: verifyReason,
      collectedAmount:
        mode === "collect_cod"
          ? Number(verifyAmount) || order.total
          : undefined,
    });
    setVerifyBusy(false);
    if (ok) {
      setVerifyModal(null);
      setVerifyRef("");
      setVerifyAmount("");
      setVerifyReason("");
    }
  };

  const handleConfirmPayoutPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutModal || payoutBusy) return;
    setPayoutBusy(true);
    const ok = await updatePayoutStatus(payoutModal.id, "paid", payoutRef);
    setPayoutBusy(false);
    if (ok) {
      setPayoutModal(null);
      setPayoutRef("");
    }
  };

  const activeApprovalList =
    approvalQueue === "bank_pending"
      ? bankPendingOrders
      : approvalQueue === "cod_pending"
      ? codPendingOrders
      : approvalQueue === "card"
      ? cardOrders
      : approvalQueue === "verified"
      ? verifiedPaidOrders
      : rejectedBankOrders;

  return (
    <div className="space-y-6">
      {/* Global Filter & Export Control Bar */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#091322] flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[#22A8E3]" />
              Enterprise Payments, Escrow &amp; Commission Intelligence
            </h2>
            <p className="text-xs text-slate-500">
              100% Live Supabase Ledger • {holdDays}-Day Escrow Hold •{" "}
              {returnShare}% Return Commission Retention (Daraz/Amazon Standard)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                await Promise.all([refreshData(), refreshFinancialLedger()]);
                setRefreshing(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF8FD] text-[#0E89C2] text-xs font-bold cursor-pointer"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5", refreshing && "animate-spin")}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Date Presets + Store + Payment Method Filters */}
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
                  className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-2.5 py-1 text-[11px] font-bold text-[#091322]"
                />
                <span className="text-[11px] text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-[#F7FBFE] px-2.5 py-1 text-[11px] font-bold text-[#091322]"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              value={storeFilter}
              onChange={(val) => {
                setStoreFilter(val);
                setProductsPage(1);
                setPayoutsPage(1);
                setLedgerPage(1);
              }}
              size="sm"
              className="min-w-[180px]"
              options={[
                {
                  value: "all",
                  label: `All Verified Stores (${vendors.length})`,
                },
                ...vendors.map((v) => ({
                  value: v.id,
                  label: v.storeName,
                  sublabel: `Tier ${v.commissionRate}%`,
                })),
              ]}
            />

            <CustomSelect
              value={methodFilter}
              onChange={(val) =>
                setMethodFilter(val as "all" | PaymentMethod)
              }
              size="sm"
              align="right"
              className="min-w-[175px]"
              options={[
                { value: "all", label: "All Payment Channels" },
                { value: "cod", label: "Cash on Delivery (COD)" },
                { value: "bank_transfer", label: "Bank Transfer (Slip)" },
                { value: "card", label: "Card Payment" },
              ]}
            />
          </div>
        </div>
      </div>

      {/* 6 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Collected Gross Revenue
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(kpis.grossCollected)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {kpis.unitsSold} verified unit(s) sold • Awaiting Bank:{" "}
            <strong className="text-[#0E89C2]">
              {formatLKR(kpis.awaitingBank)}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-[#091322] text-white border border-[#22A8E3]/30 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-200">
              Total SHODEPSO Commission
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#22A8E3]/20 text-[#38BDF8] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#38BDF8] mt-2 tabular-nums">
            {formatLKR(kpis.totalCommission)}
          </p>
          <p className="text-[11px] text-sky-100/80 mt-1">
            Sales: <strong>{formatLKR(kpis.normalCommission)}</strong> • Return
            Fees: <strong className="text-emerald-300">{formatLKR(kpis.returnCommission)}</strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-amber-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              COD Pending Collection
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-amber-700 mt-2 tabular-nums">
            {formatLKR(kpis.pendingCod)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {codPendingOrders.length} COD order(s) awaiting Admin cash
            verification
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Locked in {holdDays}-Day Escrow Hold
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#EFF8FD] text-[#0E89C2] flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#091322] mt-2 tabular-nums">
            {formatLKR(kpis.inEscrowTotal)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            In Transit:{" "}
            <strong className="text-[#0E89C2]">
              {formatLKR(kpis.inTransitTotal)}
            </strong>{" "}
            • Return Frozen:{" "}
            <strong
              className={
                kpis.returnFrozenTotal > 0
                  ? "text-rose-600"
                  : "text-slate-600"
              }
            >
              {formatLKR(kpis.returnFrozenTotal)}
            </strong>
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Customer Refunds Issued
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-rose-600 mt-2 tabular-nums">
            {formatLKR(kpis.refundsIssued)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            100% refunded to buyers •{" "}
            <strong className="text-emerald-700">
              {formatLKR(kpis.returnCommission)}
            </strong>{" "}
            retained fee
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-emerald-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Released Store Payable
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-2 tabular-nums">
            {formatLKR(kpis.availablePayable)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            Pending Payout Requests:{" "}
            <strong className="text-[#091322]">
              {formatLKR(kpis.pendingPayoutReqTotal)}
            </strong>
          </p>
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            ["charts", "Charts & Channels", undefined],
            [
              "approvals",
              "Payment Approvals (Bank & COD)",
              totalActionableApprovals,
            ],
            ["stores", `Store-Wise Finance (${storeSummaries.length})`, undefined],
            [
              "escrow",
              `Order Escrow Breakdown (${escrowAuditItems.length})`,
              escrowAuditItems.filter(
                (e) => e.settlementState === "return_frozen"
              ).length || undefined,
            ],
            ["products", `Product Commissions (${productRows.length})`, undefined],
            [
              "payouts",
              "Vendor Payouts",
              filteredPayouts.filter((p) => p.status !== "paid").length,
            ],
            ["ledger", `Accounting Ledger (${filteredLedger.length})`, undefined],
          ] as [FinanceSubTab, string, number | undefined][]
        ).map(([id, label, badge]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={cn(
              "px-4 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-all",
              subTab === id
                ? "shodepso-cyan-gradient text-white shadow-md shadow-[#22A8E3]/25"
                : "bg-white border border-slate-200 text-slate-600 hover:border-[#22A8E3] hover:text-[#091322]"
            )}
          >
            {label}
            {badge !== undefined && badge > 0 && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[10px] font-extrabold",
                  subTab === id
                    ? "bg-white/25 text-white"
                    : "bg-amber-100 text-amber-800"
                )}
              >
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ================================================================
          SUB-TAB 1: ADVANCED DATE-WISE CHARTS & PAYMENT CHANNELS
          ================================================================ */}
      {subTab === "charts" && (
        <div className="space-y-6">
          {/* Date-Wise Revenue vs Commission vs Seller Profit Chart */}
          <div className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#22A8E3]" />
                  Date-Wise Revenue, Platform Commission &amp; Seller Net Profit
                </h3>
                <p className="text-xs text-slate-500">
                  Only verified/collected orders &amp; processed return fees
                  appear in live financial analytics
                </p>
              </div>
            </div>

            {dailySeries.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-xs text-slate-400 bg-[#F9FCFE] rounded-2xl border border-dashed border-slate-200">
                <p className="font-bold text-slate-500">
                  No verified payments in the selected date range
                </p>
                <p className="mt-1">
                  Approve pending Bank Slips or mark COD orders collected in
                  Payment Approvals to see live charts!
                </p>
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <defs>
                      <linearGradient id="finGross" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#22A8E3" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#22A8E3" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="finComm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#091322" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#091322" stopOpacity={0} />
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
                      name="Collected Gross"
                      stroke="#22A8E3"
                      strokeWidth={2.5}
                      fill="url(#finGross)"
                    />
                    <Area
                      type="monotone"
                      dataKey="sellerProfit"
                      name="Net Seller Profit"
                      stroke="#10B981"
                      strokeWidth={2}
                      fillOpacity={0}
                    />
                    <Area
                      type="monotone"
                      dataKey="totalCommission"
                      name="SHODEPSO Commission"
                      stroke="#091322"
                      strokeWidth={2.5}
                      fill="url(#finComm)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Payment Channel Split Cards + Store Comparison Bar Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Payment Channel Breakdown */}
            <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm space-y-4">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
                Payment Channel Breakdown
              </h3>
              <div className="space-y-3">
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
                      className="rounded-2xl bg-[#F7FBFE] border border-slate-200/70 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-2">
                          <Icon className="w-4 h-4 text-[#22A8E3]" />
                          {ch.label}
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">
                          {ch.orderCount} order(s)
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] pt-1">
                        <div>
                          <p className="text-slate-400 font-bold">Collected</p>
                          <p className="font-extrabold text-emerald-700 tabular-nums">
                            {formatLKR(ch.collectedAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-400 font-bold">Pending</p>
                          <p className="font-extrabold text-amber-700 tabular-nums">
                            {formatLKR(ch.pendingAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-400 font-bold">Commission</p>
                          <p className="font-extrabold text-[#0E89C2] tabular-nums">
                            {formatLKR(ch.commissionEarned)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Store-Wise Revenue & Commission Bar Chart */}
            <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-6 shadow-sm">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322] mb-4">
                Store-Wise Collected Revenue vs. SHODEPSO Commission
              </h3>
              {storeSummaries.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                  No stores available.
                </div>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={storeSummaries.slice(0, 8)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="storeName" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(val: number, name: string) => [
                          formatLKR(val),
                          name,
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="grossCollectedRevenue"
                        name="Gross Revenue"
                        fill="#22A8E3"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="totalPlatformCommission"
                        name="SHODEPSO Commission"
                        fill="#091322"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================
          SUB-TAB 2: ADMIN-ONLY PAYMENT APPROVALS (BANK SLIPS, COD, CARD)
          ================================================================ */}
      {subTab === "approvals" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                [
                  "bank_pending",
                  `Bank Slips Pending (${bankPendingOrders.length})`,
                ],
                [
                  "cod_pending",
                  `COD Pending Collection (${codPendingOrders.length})`,
                ],
                ["card", `Card Payments (${cardOrders.length})`],
                ["verified", `Verified Paid (${verifiedPaidOrders.length})`],
                ["rejected", `Rejected Slips (${rejectedBankOrders.length})`],
              ] as [ApprovalQueueTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setApprovalQueue(key)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-all",
                  approvalQueue === key
                    ? "bg-[#091322] text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-[#22A8E3]"
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            {activeApprovalList.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                No orders in this payment queue right now.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeApprovalList.map((order) => {
                  const activeItems = order.items.filter(
                    (i) => i.status !== "cancelled"
                  );
                  const allDelivered =
                    activeItems.length > 0 &&
                    activeItems.every((i) => i.status === "delivered");
                  const storeNames = Array.from(
                    new Set(
                      activeItems.map(
                        (i) => getVendorById(i.vendorId)?.storeName || "Store"
                      )
                    )
                  );
                  const orderComm = activeItems.reduce(
                    (s, i) => s + i.commissionAmount,
                    0
                  );

                  return (
                    <div
                      key={order.id}
                      className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#F9FCFE]"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        {order.bankSlipUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSlipPreviewUrl(order.bankSlipUrl || null)
                            }
                            className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#22A8E3]/40 bg-[#F4FAFE] shrink-0 group cursor-pointer"
                            title="Click to inspect R2 bank slip"
                          >
                            <img
                              src={order.bankSlipUrl}
                              alt="Bank Slip"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute inset-0 bg-[#091322]/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Eye className="w-4 h-4" />
                            </span>
                          </button>
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center shrink-0">
                            {order.paymentMethod === "cod" ? (
                              <Banknote className="w-5 h-5" />
                            ) : order.paymentMethod === "card" ? (
                              <CreditCard className="w-5 h-5" />
                            ) : (
                              <Building2 className="w-5 h-5" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-[#091322]">
                              {order.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold uppercase">
                              {order.paymentMethod.replace("_", " ")}
                            </span>
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                                order.paymentStatus === "paid"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : order.paymentStatus === "rejected"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-800"
                              )}
                            >
                              {order.paymentStatus.replace("_", " ")}
                            </span>
                            {allDelivered && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                                ✓ Delivered
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-600">
                            <strong>{order.customerName}</strong> (
                            {order.customerPhone}) • Stores:{" "}
                            <strong>{storeNames.join(", ")}</strong> •{" "}
                            {String(order.createdAt).slice(0, 10)}
                          </p>

                          <p className="text-xs text-slate-500">
                            Order Total:{" "}
                            <strong className="text-[#091322] tabular-nums">
                              {formatLKR(order.total)}
                            </strong>{" "}
                            • Est. SHODEPSO Commission:{" "}
                            <strong className="text-[#0E89C2] tabular-nums">
                              {formatLKR(orderComm)}
                            </strong>
                            {order.paymentReference && (
                              <span className="ml-2 text-emerald-700 font-bold">
                                • Ref: {order.paymentReference}
                              </span>
                            )}
                          </p>

                          {order.paymentRejectionReason && (
                            <p className="text-[11px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1 inline-block">
                              Rejection Reason: {order.paymentRejectionReason}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Admin-Only Payment Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {order.bankSlipUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setSlipPreviewUrl(order.bankSlipUrl || null)
                            }
                            className="px-3 py-2 rounded-xl bg-[#F4FAFE] hover:bg-[#EFF8FD] text-[#0E89C2] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Inspect Slip
                          </button>
                        )}

                        {order.paymentStatus !== "paid" &&
                          order.paymentMethod === "bank_transfer" && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyModal({
                                    order,
                                    mode: "approve_bank",
                                  });
                                  setVerifyRef("");
                                  setVerifyReason("");
                                }}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve Slip
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setVerifyModal({
                                    order,
                                    mode: "reject_bank",
                                  });
                                  setVerifyReason("");
                                }}
                                className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}

                        {order.paymentStatus !== "paid" &&
                          order.paymentMethod === "cod" && (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyModal({ order, mode: "collect_cod" });
                                setVerifyAmount(String(order.total));
                                setVerifyRef("");
                              }}
                              className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              Mark COD Collected
                            </button>
                          )}

                        {order.paymentStatus !== "paid" &&
                          order.paymentMethod === "card" && (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyModal({ order, mode: "approve_bank" });
                                setVerifyRef("");
                              }}
                              className="px-3.5 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold cursor-pointer"
                            >
                              Verify Card Payment
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================
          SUB-TAB 3: STORE-WISE REVENUE, COMMISSION & ESCROW TABLE
          ================================================================ */}
      {subTab === "stores" && (
        <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
                Store-Wise Financial Breakdown ({storeSummaries.length})
              </h3>
              <p className="text-xs text-slate-500">
                Click any store to drill down into its product-level commissions
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                <tr>
                  <th className="px-5 py-3.5">Store</th>
                  <th className="px-3 py-3.5 text-right">Gross Collected</th>
                  <th className="px-3 py-3.5 text-right">Sales Comm (To SHODEPSO)</th>
                  <th className="px-3 py-3.5 text-right">Return 5% (To SHODEPSO)</th>
                  <th className="px-3 py-3.5 text-right">Refunds</th>
                  <th className="px-3 py-3.5 text-right">Seller Net Payable</th>
                  <th className="px-3 py-3.5 text-right">In Transit</th>
                  <th className="px-3 py-3.5 text-right">Return Frozen</th>
                  <th className="px-3 py-3.5 text-right">{holdDays}d Escrow</th>
                  <th className="px-3 py-3.5 text-right">Available</th>
                  <th className="px-5 py-3.5 text-right">Paid Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {storeSummaries.map((st) => (
                  <tr
                    key={st.vendorId}
                    onClick={() => {
                      setStoreFilter(st.vendorId);
                      setSubTab("escrow");
                      setEscrowPage(1);
                    }}
                    className="hover:bg-[#F7FBFE] cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-extrabold text-[#091322] inline-flex items-center gap-1">
                        <Store className="w-3.5 h-3.5 text-[#22A8E3]" />
                        {st.storeName}
                        {st.verified && (
                          <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                        )}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Tier {st.commissionRate}% • {st.orderCount} order(s) •{" "}
                        {st.unitsSold} unit(s)
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-[#091322] tabular-nums">
                      {formatLKR(st.grossCollectedRevenue)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-[#0E89C2] tabular-nums">
                      {formatLKR(st.normalCommission)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-[#0E89C2] tabular-nums">
                      {formatLKR(st.returnRetentionCommission)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold text-rose-600 tabular-nums">
                      {formatLKR(st.refundsIssued)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-[#091322] tabular-nums">
                      {formatLKR(st.netSellerProfit)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold text-[#0E89C2] tabular-nums">
                      {formatLKR(st.inTransitBalance)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold text-rose-600 tabular-nums">
                      {formatLKR(st.returnFrozenBalance)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-bold text-amber-700 tabular-nums">
                      <p>{formatLKR(st.netEscrowBalance)}</p>
                      {st.unabsorbedReturnFees > 0 &&
                        st.inEscrowBalance > 0 && (
                          <p className="text-[10px] font-bold text-slate-400">
                            Gross {formatLKR(st.inEscrowBalance)}
                          </p>
                        )}
                    </td>
                    <td className="px-3 py-3.5 text-right font-extrabold text-emerald-700 tabular-nums">
                      {formatLKR(st.availableToWithdraw)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-500 tabular-nums">
                      {formatLKR(st.paidOutTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================
          SUB-TAB 3B: ORDER-BY-ORDER ESCROW & FROZEN FUNDS BREAKDOWN
          ================================================================ */}
      {subTab === "escrow" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#22A8E3]" />
                Order-by-Order Escrow, In-Transit &amp; Return-Frozen Audit (
                {escrowAuditItems.length})
              </h3>
              <p className="text-xs text-slate-500">
                Exact rupee-for-rupee view showing why every seller earning is
                In Transit, Return-Frozen, inside {holdDays}-Day Escrow, or
                Released
              </p>
            </div>
            {escrowAuditItems.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No active order items found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3.5">Order / Product</th>
                      <th className="px-3 py-3.5">Store</th>
                      <th className="px-3 py-3.5">Order / Pay Status</th>
                      <th className="px-3 py-3.5 text-right">Gross</th>
                      <th className="px-3 py-3.5 text-right">Commission</th>
                      <th className="px-3 py-3.5 text-right">Seller Net</th>
                      <th className="px-5 py-3.5 text-right">Escrow Bucket</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {escrowAuditItems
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
                          <td className="px-3 py-3.5 font-semibold text-slate-600">
                            {getVendorById(ev.item.vendorId)?.storeName ||
                              "Store"}
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="uppercase text-[10px] font-extrabold text-[#091322] block">
                              {ev.item.status}
                            </span>
                            <span className="text-[10px] text-slate-500 uppercase font-bold">
                              {ev.order.paymentMethod.replace("_", " ")} •{" "}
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
                              <span className="text-[#091322]">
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
                                🔒 7d Escrow ({ev.daysLeftInEscrow}d left •{" "}
                                {ev.escrowReleaseDate
                                  ?.toISOString()
                                  .slice(0, 10)}
                                )
                              </span>
                            )}
                            {ev.settlementState === "return_frozen" && (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold">
                                ⚠ Frozen (Open Return Request)
                              </span>
                            )}
                            {ev.settlementState === "in_transit" && (
                              <span className="px-2.5 py-1 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[10px] font-extrabold">
                                🚚 In Transit (Not Delivered)
                              </span>
                            )}
                            {ev.settlementState === "pending_payment" && (
                              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-extrabold">
                                Pending Payment Verify
                              </span>
                            )}
                            {ev.settlementState === "refunded" && (
                              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold">
                                Refunded (100% Buyer • -{ev.returnCommissionRate}% Fee)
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
            totalItems={escrowAuditItems.length}
            pageSize={PAGE_SIZE}
            onPageChange={setEscrowPage}
            itemLabel="items"
          />
        </div>
      )}

      {/* ================================================================
          SUB-TAB 4: PRODUCT-WISE COMMISSION BREAKDOWN TABLE
          ================================================================ */}
      {subTab === "products" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#22A8E3]" />
                  Product-Wise Sales &amp; Commission Intelligence (
                  {productRows.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Exact commission earned by SHODEPSO per product (including
                  return retention fees)
                </p>
              </div>
              <div className="relative sm:w-60">
                <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => {
                    setProductSearch(e.target.value);
                    setProductsPage(1);
                  }}
                  placeholder="Search product or store..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] pl-8 pr-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            {productRows.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                No verified product sales found for the current filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7FBFE] text-slate-500 uppercase text-[10px] font-extrabold border-b border-slate-100">
                    <tr>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-3 py-3.5">Store</th>
                      <th className="px-3 py-3.5 text-right">Units</th>
                      <th className="px-3 py-3.5 text-right">Collected Sales</th>
                      <th className="px-3 py-3.5 text-right">Comm %</th>
                      <th className="px-3 py-3.5 text-right">Sales Comm</th>
                      <th className="px-3 py-3.5 text-right">Return Fee</th>
                      <th className="px-3 py-3.5 text-right">Total SHODEPSO</th>
                      <th className="px-5 py-3.5 text-right">Seller Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {productRows
                      .slice(
                        (productsPage - 1) * PAGE_SIZE,
                        productsPage * PAGE_SIZE
                      )
                      .map((row) => (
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
                          <td className="px-3 py-3.5 font-semibold text-slate-600">
                            {row.vendorName}
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold tabular-nums">
                            {row.unitsSold}
                          </td>
                          <td className="px-3 py-3.5 text-right font-extrabold text-[#091322] tabular-nums">
                            {formatLKR(row.collectedGross)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold text-slate-500">
                            {row.avgCommissionRate}%
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold text-[#0E89C2] tabular-nums">
                            {formatLKR(row.normalCommission)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-bold text-emerald-700 tabular-nums">
                            {formatLKR(row.returnRetentionCommission)}
                          </td>
                          <td className="px-3 py-3.5 text-right font-extrabold text-[#091322] tabular-nums">
                            {formatLKR(row.totalCommission)}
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

          <Pagination
            currentPage={productsPage}
            totalItems={productRows.length}
            pageSize={PAGE_SIZE}
            onPageChange={setProductsPage}
            itemLabel="products"
          />
        </div>
      )}

      {/* ================================================================
          SUB-TAB 5: VENDOR PAYOUTS SETTLEMENT (WITH TRANSFER REF #)
          ================================================================ */}
      {subTab === "payouts" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322]">
                Vendor Payout Requests ({filteredPayouts.length})
              </h3>
              <p className="text-xs text-slate-500">
                Payouts are strictly validated against each store&apos;s{" "}
                {holdDays}-day released escrow balance in Supabase
              </p>
            </div>
            {filteredPayouts.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No vendor payout requests yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPayouts
                  .slice(
                    (payoutsPage - 1) * PAGE_SIZE,
                    payoutsPage * PAGE_SIZE
                  )
                  .map((pay) => (
                    <div
                      key={pay.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FCFE]"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-extrabold text-[#091322]">
                          {pay.vendorName} —{" "}
                          <span className="text-[#0E89C2] tabular-nums">
                            {formatLKR(pay.amount)}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500">
                          {pay.bankName} • {pay.accountNumber} (
                          {pay.accountHolder}) • Requested {pay.requestedAt}
                        </p>
                        {pay.referenceNo && (
                          <p className="text-[11px] font-bold text-emerald-700">
                            Bank Transfer Ref: {pay.referenceNo}
                            {pay.paidAt ? ` • Settled ${pay.paidAt}` : ""}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "px-3 py-1 rounded-full text-[10px] font-extrabold uppercase",
                            pay.status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : pay.status === "processing"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-[#EFF8FD] text-[#0E89C2]"
                          )}
                        >
                          {pay.status}
                        </span>
                        {pay.status === "pending" && (
                          <button
                            type="button"
                            onClick={() =>
                              void updatePayoutStatus(pay.id, "processing")
                            }
                            className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-extrabold cursor-pointer"
                          >
                            Mark Processing
                          </button>
                        )}
                        {pay.status !== "paid" && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutModal(pay);
                              setPayoutRef(pay.referenceNo || "");
                            }}
                            className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
                          >
                            Settle &amp; Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <Pagination
            currentPage={payoutsPage}
            totalItems={filteredPayouts.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPayoutsPage}
            itemLabel="payouts"
          />
        </div>
      )}

      {/* ================================================================
          SUB-TAB 6: IMMUTABLE FINANCIAL LEDGER (SUPABASE TABLE)
          ================================================================ */}
      {subTab === "ledger" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-[#091322] flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#22A8E3]" />
                Live Financial Accounting Ledger ({filteredLedger.length})
              </h3>
            </div>
            {filteredLedger.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No ledger entries in this period yet. Verified bank slips, COD
                collections, refunds, and payouts are recorded here
                automatically.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredLedger
                  .slice((ledgerPage - 1) * PAGE_SIZE, ledgerPage * PAGE_SIZE)
                  .map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#F9FCFE]"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase",
                              entry.entryType === "return_refund" ||
                                entry.entryType === "bank_slip_rejected"
                                ? "bg-rose-50 text-rose-700"
                                : entry.entryType === "cod_collected" ||
                                  entry.entryType === "payment_verified"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-[#EFF8FD] text-[#0E89C2]"
                            )}
                          >
                            {entry.entryType.replace(/_/g, " ")}
                          </span>
                          {entry.orderNumber && (
                            <span className="text-xs font-extrabold text-[#091322]">
                              {entry.orderNumber}
                            </span>
                          )}
                          {entry.vendorName && (
                            <span className="text-xs font-bold text-[#0E89C2]">
                              • {entry.vendorName}
                            </span>
                          )}
                          {entry.referenceNo && (
                            <span className="text-[11px] font-bold text-slate-500">
                              Ref: {entry.referenceNo}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600">
                          {entry.productTitle
                            ? `${entry.productTitle} — `
                            : ""}
                          {entry.notes}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                        {entry.grossAmount !== 0 && (
                          <div className="text-right">
                            <p className="text-[10px] text-slate-400 font-bold">
                              Gross
                            </p>
                            <p className="font-extrabold text-[#091322] tabular-nums">
                              {formatLKR(entry.grossAmount)}
                            </p>
                          </div>
                        )}
                        {(entry.commissionAmount !== 0 ||
                          entry.returnCommissionAmount !== 0) && (
                          <div className="text-right">
                            <p className="text-[10px] text-slate-400 font-bold">
                              SHODEPSO Comm
                            </p>
                            <p className="font-extrabold text-[#0E89C2] tabular-nums">
                              {formatLKR(
                                entry.returnCommissionAmount > 0
                                  ? entry.returnCommissionAmount
                                  : entry.commissionAmount
                              )}
                            </p>
                          </div>
                        )}
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {String(entry.createdAt).slice(0, 10)}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
          <Pagination
            currentPage={ledgerPage}
            totalItems={filteredLedger.length}
            pageSize={PAGE_SIZE}
            onPageChange={setLedgerPage}
            itemLabel="entries"
          />
        </div>
      )}

      {/* ================================================================
          BANK SLIP FULLSCREEN LIGHTBOX PREVIEW
          ================================================================ */}
      {slipPreviewUrl && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/80 backdrop-blur-sm"
            onClick={() => setSlipPreviewUrl(null)}
          />
          <div className="relative z-10 max-w-2xl w-full bg-white rounded-3xl p-4 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#091322]">
                Customer Bank Transfer Slip (Cloudflare R2)
              </h3>
              <div className="flex items-center gap-2">
                <a
                  href={slipPreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFF8FD] text-[#0E89C2] text-xs font-bold"
                >
                  Open Original <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSlipPreviewUrl(null)}
                  className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img
              src={slipPreviewUrl}
              alt="Bank Slip Full Preview"
              className="w-full max-h-[75vh] object-contain rounded-2xl bg-[#F4FAFE] border border-slate-200"
            />
          </div>
        </div>
      )}

      {/* ================================================================
          ADMIN VERIFY PAYMENT / COLLECT COD / REJECT SLIP MODAL
          ================================================================ */}
      {verifyModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !verifyBusy && setVerifyModal(null)}
          />
          <form
            onSubmit={handleConfirmVerifyModal}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322]">
                {verifyModal.mode === "collect_cod"
                  ? "Confirm COD Cash Collection"
                  : verifyModal.mode === "reject_bank"
                  ? "Reject Bank Transfer Slip"
                  : "Approve Bank Payment"}
              </h3>
              <button
                type="button"
                onClick={() => !verifyBusy && setVerifyModal(null)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 p-3.5 text-xs space-y-1">
              <p className="font-extrabold text-[#091322]">
                {verifyModal.order.orderNumber} —{" "}
                {verifyModal.order.customerName}
              </p>
              <p className="text-slate-500">
                Order Total:{" "}
                <strong className="text-[#091322]">
                  {formatLKR(verifyModal.order.total)}
                </strong>{" "}
                • {verifyModal.order.paymentMethod.replace("_", " ").toUpperCase()}
              </p>
            </div>

            {verifyModal.mode === "collect_cod" && (
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Cash Collected Amount (LKR) *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  value={verifyAmount}
                  onChange={(e) => setVerifyAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-extrabold"
                />
              </div>
            )}

            {verifyModal.mode !== "reject_bank" ? (
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  {verifyModal.mode === "collect_cod"
                    ? "Courier / Cash Receipt Reference (Optional)"
                    : "Bank Transfer Reference # (Optional)"}
                </label>
                <input
                  value={verifyRef}
                  onChange={(e) => setVerifyRef(e.target.value)}
                  placeholder={
                    verifyModal.mode === "collect_cod"
                      ? "e.g., DOMEX-COD-88412"
                      : "e.g., CEFT-2026-99102"
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-[11px] text-rose-800 font-semibold">
                  Rejecting this slip will <strong>auto-cancel the order</strong>,{" "}
                  <strong>restore product stock</strong>, and{" "}
                  <strong>email the customer</strong> automatically.
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    "Payment not received in SHODEPSO bank account",
                    "Transferred amount does not match order total",
                    "Invalid, blurry, or unreadable bank slip",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVerifyReason(preset)}
                      className="px-2 py-1 rounded-lg bg-[#F7FBFE] hover:bg-rose-50 border border-slate-200 text-[10px] font-bold text-[#091322] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Rejection Reason (Sent to Customer via Email) *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={verifyReason}
                    onChange={(e) => setVerifyReason(e.target.value)}
                    placeholder="e.g., Payment not received / transferred amount does not match order total..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={verifyBusy}
              className={cn(
                "w-full py-3 rounded-2xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-60",
                verifyModal.mode === "reject_bank"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "shodepso-cyan-gradient"
              )}
            >
              {verifyBusy
                ? "Updating Live Ledger..."
                : verifyModal.mode === "collect_cod"
                ? "Confirm COD Cash Collected → Credit Ledger"
                : verifyModal.mode === "reject_bank"
                ? "Reject Slip, Cancel Order & Restore Stock"
                : "Approve Payment & Activate Escrow"}
            </button>
          </form>
        </div>
      )}

      {/* ================================================================
          ADMIN SETTLE VENDOR PAYOUT MODAL
          ================================================================ */}
      {payoutModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !payoutBusy && setPayoutModal(null)}
          />
          <form
            onSubmit={handleConfirmPayoutPaid}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/30 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322]">
                Settle Vendor Payout
              </h3>
              <button
                type="button"
                onClick={() => !payoutBusy && setPayoutModal(null)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#F7FBFE] border border-slate-200 p-3.5 text-xs space-y-1">
              <p className="font-extrabold text-[#091322]">
                {payoutModal.vendorName} — {formatLKR(payoutModal.amount)}
              </p>
              <p className="text-slate-500">
                {payoutModal.bankName} • {payoutModal.accountNumber} (
                {payoutModal.accountHolder})
              </p>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Bank Transfer / CEFT Reference # *
              </label>
              <input
                required
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                placeholder="e.g., COMBANK-TXN-772910"
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
              />
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
              Confirm you have transferred {formatLKR(payoutModal.amount)} to
              this store&apos;s bank account.
            </div>

            <button
              type="submit"
              disabled={payoutBusy}
              className="w-full py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
            >
              {payoutBusy
                ? "Recording Settlement..."
                : "Confirm Transfer & Mark Paid"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
