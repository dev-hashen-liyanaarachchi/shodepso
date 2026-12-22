import {
  Order,
  OrderItem,
  PaymentMethod,
  PayoutRequest,
  ReturnRequest,
  Vendor,
} from "@/types/marketplace";

export type DatePreset = "today" | "7d" | "30d" | "month" | "all" | "custom";

export interface DateRangeFilter {
  preset: DatePreset;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
}

export interface EscrowItemEvaluation {
  order: Order;
  item: OrderItem;
  grossAmount: number;
  isCancelled: boolean;
  isRefunded: boolean;
  hasActiveReturn: boolean;
  isPaymentPaid: boolean;
  isCodPendingCollection: boolean;
  isBankAwaitingApproval: boolean;
  isBankRejected: boolean;
  isDelivered: boolean;
  escrowReleaseDate: Date | null;
  daysLeftInEscrow: number;
  /**
   * - "cancelled": cancelled item
   * - "refunded": refunded to buyer; SHODEPSO retained returnCommissionAmount from seller
   * - "return_frozen": return requested/approved, awaiting final admin refund
   * - "pending_payment": COD not yet collected or bank slip not approved
   * - "in_transit": payment verified/paid, awaiting delivery
   * - "in_escrow": delivered & paid, inside 7-day buyer protection hold
   * - "released": delivered & paid & 7-day hold completed (withdrawable!)
   */
  settlementState:
    | "cancelled"
    | "refunded"
    | "return_frozen"
    | "pending_payment"
    | "in_transit"
    | "in_escrow"
    | "released";
  returnCommissionRate: number;
  returnCommissionAmount: number;
}

export interface StoreFinanceSummary {
  vendorId: string;
  storeName: string;
  commissionRate: number;
  verified: boolean;
  orderCount: number;
  unitsSold: number;
  grossCollectedRevenue: number;
  pendingCodRevenue: number;
  awaitingBankRevenue: number;
  normalCommission: number;
  returnRetentionCommission: number;
  totalPlatformCommission: number;
  refundsIssued: number;
  netSellerProfit: number;
  inTransitBalance: number;
  inEscrowBalance: number;
  netEscrowBalance: number;
  unabsorbedReturnFees: number;
  returnFrozenBalance: number;
  releasedEarnings: number;
  paidOutTotal: number;
  pendingPayoutTotal: number;
  availableToWithdraw: number;
}

export interface ProductCommissionRow {
  productKey: string;
  productId: string;
  productTitle: string;
  productImage: string;
  vendorId: string;
  vendorName: string;
  unitsSold: number;
  collectedGross: number;
  avgCommissionRate: number;
  normalCommission: number;
  returnRetentionCommission: number;
  totalCommission: number;
  refundsIssued: number;
  netSellerProfit: number;
}

export interface DailyFinancePoint {
  date: string;
  label: string;
  grossRevenue: number;
  normalCommission: number;
  returnCommission: number;
  totalCommission: number;
  sellerProfit: number;
  refunds: number;
  codRevenue: number;
  bankRevenue: number;
  cardRevenue: number;
}

export interface PaymentChannelSummary {
  method: PaymentMethod;
  label: string;
  orderCount: number;
  collectedAmount: number;
  pendingAmount: number;
  rejectedAmount: number;
  commissionEarned: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function getDateRangeBounds(filter: DateRangeFilter): {
  startMs: number | null;
  endMs: number | null;
} {
  const now = new Date();
  if (filter.preset === "all") return { startMs: null, endMs: null };

  if (filter.preset === "today") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return { startMs: start.getTime(), endMs: now.getTime() + DAY_MS };
  }
  if (filter.preset === "7d") {
    const start = new Date(now.getTime() - 6 * DAY_MS);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: now.getTime() + DAY_MS };
  }
  if (filter.preset === "30d") {
    const start = new Date(now.getTime() - 29 * DAY_MS);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: now.getTime() + DAY_MS };
  }
  if (filter.preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { startMs: start.getTime(), endMs: now.getTime() + DAY_MS };
  }

  // Custom
  const startMs = filter.fromDate
    ? new Date(`${filter.fromDate}T00:00:00`).getTime()
    : null;
  const endMs = filter.toDate
    ? new Date(`${filter.toDate}T23:59:59.999`).getTime()
    : null;
  return {
    startMs: Number.isNaN(startMs as number) ? null : startMs,
    endMs: Number.isNaN(endMs as number) ? null : endMs,
  };
}

export function isTimestampInRange(
  iso: string | null | undefined,
  bounds: { startMs: number | null; endMs: number | null }
): boolean {
  if (!bounds.startMs && !bounds.endMs) return true;
  if (!iso) return false;
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  if (bounds.startMs !== null && ts < bounds.startMs) return false;
  if (bounds.endMs !== null && ts > bounds.endMs) return false;
  return true;
}

export function evaluateOrderItemsFinance(
  orders: Order[],
  returnRequests: ReturnRequest[],
  escrowHoldDays = 7,
  returnCommissionShare = 50
): EscrowItemEvaluation[] {
  const returnsByItemId = new Map<string, ReturnRequest>();
  for (const rr of returnRequests) {
    if (rr.requestType === "return") {
      returnsByItemId.set(rr.orderItemId, rr);
    }
  }

  const nowMs = Date.now();
  const rows: EscrowItemEvaluation[] = [];

  for (const order of orders) {
    const isPaymentPaid = order.paymentStatus === "paid";
    const isCodPendingCollection =
      order.paymentMethod === "cod" && order.paymentStatus !== "paid";
    const isBankAwaitingApproval =
      order.paymentMethod === "bank_transfer" &&
      (order.paymentStatus === "awaiting_verification" ||
        order.paymentStatus === "pending");
    const isBankRejected =
      order.paymentMethod === "bank_transfer" &&
      order.paymentStatus === "rejected";

    for (const item of order.items) {
      const grossAmount = round2(item.unitPrice * item.quantity);
      const isCancelled = item.status === "cancelled";
      const rr = returnsByItemId.get(item.id);
      const isRefunded =
        item.escrowStatus === "refunded" || rr?.status === "refunded";
      const hasActiveReturn =
        Boolean(rr) && (rr?.status === "pending" || rr?.status === "approved");
      const isDelivered = item.status === "delivered";

      let escrowReleaseDate: Date | null = null;
      let daysLeftInEscrow = 0;

      if (isDelivered) {
        if (item.escrowReleaseAt) {
          escrowReleaseDate = new Date(item.escrowReleaseAt);
        } else {
          const baseTs = item.deliveredAt || item.updatedAt || order.createdAt;
          escrowReleaseDate = new Date(
            new Date(baseTs).getTime() + escrowHoldDays * DAY_MS
          );
        }
        const remMs = escrowReleaseDate.getTime() - nowMs;
        daysLeftInEscrow = remMs > 0 ? Math.ceil(remMs / DAY_MS) : 0;
      }

      // Compute return commission (Daraz/Amazon model: 50% of normal rate, e.g. 10% -> 5%)
      const defaultRetainRate = round2(
        (item.commissionRate * returnCommissionShare) / 100
      );
      const returnCommissionRate = isRefunded
        ? item.returnCommissionRate && item.returnCommissionRate > 0
          ? item.returnCommissionRate
          : rr?.returnCommissionRate && rr.returnCommissionRate > 0
          ? rr.returnCommissionRate
          : defaultRetainRate
        : 0;
      const returnCommissionAmount = isRefunded
        ? item.returnCommissionAmount && item.returnCommissionAmount > 0
          ? item.returnCommissionAmount
          : rr?.returnCommissionAmount && rr.returnCommissionAmount > 0
          ? rr.returnCommissionAmount
          : round2((grossAmount * returnCommissionRate) / 100)
        : 0;

      let settlementState: EscrowItemEvaluation["settlementState"];
      if (isCancelled) {
        settlementState = "cancelled";
      } else if (isRefunded) {
        settlementState = "refunded";
      } else if (hasActiveReturn) {
        settlementState = "return_frozen";
      } else if (!isPaymentPaid) {
        settlementState = "pending_payment";
      } else if (!isDelivered) {
        settlementState = "in_transit";
      } else if (daysLeftInEscrow > 0) {
        settlementState = "in_escrow";
      } else {
        settlementState = "released";
      }

      rows.push({
        order,
        item,
        grossAmount,
        isCancelled,
        isRefunded,
        hasActiveReturn,
        isPaymentPaid,
        isCodPendingCollection,
        isBankAwaitingApproval,
        isBankRejected,
        isDelivered,
        escrowReleaseDate,
        daysLeftInEscrow,
        settlementState,
        returnCommissionRate,
        returnCommissionAmount,
      });
    }
  }

  return rows;
}

/**
 * Computes lifetime withdrawable wallet balances for every vendor (ignores date range for true wallet balance),
 * while also computing period-filtered revenue / commission / profit metrics when bounds are supplied!
 */
export function buildStoreFinanceSummaries(params: {
  vendors: Vendor[];
  allEvaluations: EscrowItemEvaluation[];
  filteredEvaluations: EscrowItemEvaluation[];
  payouts: PayoutRequest[];
}): StoreFinanceSummary[] {
  const { vendors, allEvaluations, filteredEvaluations, payouts } = params;

  return vendors
    .map((v) => {
      const periodItems = filteredEvaluations.filter(
        (e) => e.item.vendorId === v.id && !e.isCancelled
      );
      const lifetimeItems = allEvaluations.filter(
        (e) => e.item.vendorId === v.id && !e.isCancelled
      );
      const vendorPayouts = payouts.filter((p) => p.vendorId === v.id);

      const orderIds = new Set(periodItems.map((e) => e.order.id));
      let unitsSold = 0;
      let grossCollectedRevenue = 0;
      let pendingCodRevenue = 0;
      let awaitingBankRevenue = 0;
      let normalCommission = 0;
      let returnRetentionCommission = 0;
      let refundsIssued = 0;
      let netSellerProfit = 0;

      for (const e of periodItems) {
        if (e.isRefunded) {
          refundsIssued += e.grossAmount;
          returnRetentionCommission += e.returnCommissionAmount;
          netSellerProfit -= e.returnCommissionAmount;
        } else if (e.isPaymentPaid) {
          unitsSold += e.item.quantity;
          grossCollectedRevenue += e.grossAmount;
          normalCommission += e.item.commissionAmount;
          netSellerProfit += e.item.vendorEarning;
        } else if (e.isCodPendingCollection) {
          pendingCodRevenue += e.grossAmount;
        } else if (e.isBankAwaitingApproval) {
          awaitingBankRevenue += e.grossAmount;
        }
      }

      // Lifetime wallet & 7-day escrow breakdown (always true live balance)
      let inTransitBalance = 0;
      let inEscrowBalance = 0;
      let returnFrozenBalance = 0;
      let releasedEarnings = 0;
      let lifetimeReturnFees = 0;

      for (const e of lifetimeItems) {
        if (e.settlementState === "in_transit") {
          inTransitBalance += e.item.vendorEarning;
        } else if (e.settlementState === "in_escrow") {
          inEscrowBalance += e.item.vendorEarning;
        } else if (e.settlementState === "return_frozen") {
          returnFrozenBalance += e.item.vendorEarning;
        } else if (e.settlementState === "released") {
          releasedEarnings += e.item.vendorEarning;
        } else if (e.settlementState === "refunded") {
          lifetimeReturnFees += e.returnCommissionAmount;
        }
      }

      const paidOutTotal = vendorPayouts
        .filter((p) => p.status === "paid")
        .reduce((s, p) => s + p.amount, 0);
      const pendingPayoutTotal = vendorPayouts
        .filter((p) => p.status === "pending" || p.status === "processing")
        .reduce((s, p) => s + p.amount, 0);

      const availableToWithdraw = Math.max(
        0,
        round2(
          releasedEarnings -
            lifetimeReturnFees -
            paidOutTotal -
            pendingPayoutTotal
        )
      );

      const feesAbsorbedByReleased = Math.min(
        releasedEarnings,
        lifetimeReturnFees
      );
      const unabsorbedReturnFees = Math.max(
        0,
        round2(lifetimeReturnFees - feesAbsorbedByReleased)
      );
      const netEscrowBalance = Math.max(
        0,
        round2(inEscrowBalance - unabsorbedReturnFees)
      );

      return {
        vendorId: v.id,
        storeName: v.storeName,
        commissionRate: v.commissionRate,
        verified: v.verified,
        orderCount: orderIds.size,
        unitsSold,
        grossCollectedRevenue: round2(grossCollectedRevenue),
        pendingCodRevenue: round2(pendingCodRevenue),
        awaitingBankRevenue: round2(awaitingBankRevenue),
        normalCommission: round2(normalCommission),
        returnRetentionCommission: round2(returnRetentionCommission),
        totalPlatformCommission: round2(
          normalCommission + returnRetentionCommission
        ),
        refundsIssued: round2(refundsIssued),
        netSellerProfit: round2(netSellerProfit),
        inTransitBalance: round2(inTransitBalance),
        inEscrowBalance: round2(inEscrowBalance),
        netEscrowBalance,
        unabsorbedReturnFees,
        returnFrozenBalance: round2(returnFrozenBalance),
        releasedEarnings: round2(releasedEarnings),
        paidOutTotal: round2(paidOutTotal),
        pendingPayoutTotal: round2(pendingPayoutTotal),
        availableToWithdraw,
      };
    })
    .sort((a, b) => b.grossCollectedRevenue - a.grossCollectedRevenue);
}

export function buildProductCommissionBreakdown(
  evaluations: EscrowItemEvaluation[],
  vendors: Vendor[]
): ProductCommissionRow[] {
  const vendorMap = new Map(vendors.map((v) => [v.id, v.storeName]));
  const map = new Map<
    string,
    ProductCommissionRow & { rateWeightedSum: number; rateWeight: number }
  >();

  for (const e of evaluations) {
    if (e.isCancelled) continue;
    if (!e.isPaymentPaid && !e.isRefunded) continue;

    const key = `${e.item.vendorId}::${e.item.productId || e.item.productTitle}`;
    const existing = map.get(key) || {
      productKey: key,
      productId: e.item.productId,
      productTitle: e.item.productTitle,
      productImage: e.item.productImage,
      vendorId: e.item.vendorId,
      vendorName: vendorMap.get(e.item.vendorId) || "Store",
      unitsSold: 0,
      collectedGross: 0,
      avgCommissionRate: e.item.commissionRate,
      normalCommission: 0,
      returnRetentionCommission: 0,
      totalCommission: 0,
      refundsIssued: 0,
      netSellerProfit: 0,
      rateWeightedSum: 0,
      rateWeight: 0,
    };

    if (e.isRefunded) {
      existing.refundsIssued += e.grossAmount;
      existing.returnRetentionCommission += e.returnCommissionAmount;
      existing.netSellerProfit -= e.returnCommissionAmount;
    } else if (e.isPaymentPaid) {
      existing.unitsSold += e.item.quantity;
      existing.collectedGross += e.grossAmount;
      existing.normalCommission += e.item.commissionAmount;
      existing.netSellerProfit += e.item.vendorEarning;
      existing.rateWeightedSum += e.item.commissionRate * e.grossAmount;
      existing.rateWeight += e.grossAmount;
    }

    existing.totalCommission = round2(
      existing.normalCommission + existing.returnRetentionCommission
    );
    existing.avgCommissionRate =
      existing.rateWeight > 0
        ? round2(existing.rateWeightedSum / existing.rateWeight)
        : e.item.commissionRate;

    map.set(key, existing);
  }

  return Array.from(map.values())
    .map((r) => ({
      productKey: r.productKey,
      productId: r.productId,
      productTitle: r.productTitle,
      productImage: r.productImage,
      vendorId: r.vendorId,
      vendorName: r.vendorName,
      unitsSold: r.unitsSold,
      collectedGross: round2(r.collectedGross),
      avgCommissionRate: r.avgCommissionRate,
      normalCommission: round2(r.normalCommission),
      returnRetentionCommission: round2(r.returnRetentionCommission),
      totalCommission: round2(r.totalCommission),
      refundsIssued: round2(r.refundsIssued),
      netSellerProfit: round2(r.netSellerProfit),
    }))
    .sort((a, b) => b.totalCommission - a.totalCommission);
}

export function buildDailyFinanceSeries(
  evaluations: EscrowItemEvaluation[]
): DailyFinancePoint[] {
  const byDate = new Map<string, DailyFinancePoint>();

  for (const e of evaluations) {
    if (e.isCancelled) continue;
    if (!e.isPaymentPaid && !e.isRefunded) continue;

    const dateKey = String(
      e.order.paymentVerifiedAt || e.order.createdAt || ""
    ).slice(0, 10);
    if (!dateKey) continue;

    const point = byDate.get(dateKey) || {
      date: dateKey,
      label: formatShortDate(dateKey),
      grossRevenue: 0,
      normalCommission: 0,
      returnCommission: 0,
      totalCommission: 0,
      sellerProfit: 0,
      refunds: 0,
      codRevenue: 0,
      bankRevenue: 0,
      cardRevenue: 0,
    };

    if (e.isRefunded) {
      point.refunds += e.grossAmount;
      point.returnCommission += e.returnCommissionAmount;
      point.sellerProfit -= e.returnCommissionAmount;
    } else if (e.isPaymentPaid) {
      point.grossRevenue += e.grossAmount;
      point.normalCommission += e.item.commissionAmount;
      point.sellerProfit += e.item.vendorEarning;
      if (e.order.paymentMethod === "cod") point.codRevenue += e.grossAmount;
      else if (e.order.paymentMethod === "bank_transfer")
        point.bankRevenue += e.grossAmount;
      else point.cardRevenue += e.grossAmount;
    }

    point.totalCommission = round2(
      point.normalCommission + point.returnCommission
    );
    byDate.set(dateKey, point);
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({
      ...p,
      grossRevenue: round2(p.grossRevenue),
      normalCommission: round2(p.normalCommission),
      returnCommission: round2(p.returnCommission),
      totalCommission: round2(p.totalCommission),
      sellerProfit: round2(p.sellerProfit),
      refunds: round2(p.refunds),
      codRevenue: round2(p.codRevenue),
      bankRevenue: round2(p.bankRevenue),
      cardRevenue: round2(p.cardRevenue),
    }));
}

export function buildPaymentChannelSummaries(
  evaluations: EscrowItemEvaluation[]
): PaymentChannelSummary[] {
  const methods: { method: PaymentMethod; label: string }[] = [
    { method: "cod", label: "Cash on Delivery" },
    { method: "bank_transfer", label: "Bank Transfer (Slip)" },
    { method: "card", label: "Card Payment" },
  ];

  return methods.map(({ method, label }) => {
    const items = evaluations.filter(
      (e) => e.order.paymentMethod === method && !e.isCancelled
    );
    const orderIds = new Set(items.map((e) => e.order.id));
    let collectedAmount = 0;
    let pendingAmount = 0;
    let rejectedAmount = 0;
    let commissionEarned = 0;

    for (const e of items) {
      if (e.isRefunded) {
        commissionEarned += e.returnCommissionAmount;
      } else if (e.isPaymentPaid) {
        collectedAmount += e.grossAmount;
        commissionEarned += e.item.commissionAmount;
      } else if (e.isBankRejected) {
        rejectedAmount += e.grossAmount;
      } else {
        pendingAmount += e.grossAmount;
      }
    }

    return {
      method,
      label,
      orderCount: orderIds.size,
      collectedAmount: round2(collectedAmount),
      pendingAmount: round2(pendingAmount),
      rejectedAmount: round2(rejectedAmount),
      commissionEarned: round2(commissionEarned),
    };
  });
}

export function exportFinanceCsv(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const escape = (val: string | number) => {
    const str = String(val ?? "");
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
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
  const m = Number(parts[1]) - 1;
  return `${months[m] || parts[1]} ${Number(parts[2])}`;
}
