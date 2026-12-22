"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Package,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Star,
  Truck,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { Pagination } from "@/components/ui/Pagination";
import { useMarketplace } from "@/context/MarketplaceContext";
import { OrderItemStatus } from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

const ORDERS_PAGE_SIZE = 5;

const STEPS: { key: OrderItemStatus; label: string }[] = [
  { key: "pending", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "packed", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

export default function OrdersTrackingPage() {
  const router = useRouter();
  const {
    orders,
    currentUser,
    getVendorById,
    getProductById,
    refreshData,
    loading,
    cancelOrderItem,
    requestReturn,
    returnRequests,
    getReturnDaysLeft,
    startVendorChat,
    startAdminComplaint,
    reuploadBankSlip,
  } = useMarketplace();
  const [page, setPage] = useState(1);
  const [openingChatId, setOpeningChatId] = useState<string | null>(null);
  const [reuploadingOrderId, setReuploadingOrderId] = useState<string | null>(
    null
  );

  // Action modal for Cancel, Return, or Admin Complaint
  const [actionModal, setActionModal] = useState<{
    mode: "cancel" | "return" | "complaint";
    orderId: string;
    orderNumber: string;
    itemId: string;
    productTitle: string;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const myOrders = currentUser
    ? orders.filter(
        (o) =>
          o.customerId === currentUser.id ||
          o.customerEmail.toLowerCase() === currentUser.email.toLowerCase() ||
          currentUser.role === "admin"
      )
    : [];

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal || submitting) return;
    setSubmitting(true);

    if (actionModal.mode === "complaint") {
      const convId = await startAdminComplaint({
        subject: `Order Issue — ${actionModal.orderNumber}`,
        orderNumber: actionModal.orderNumber,
        initialMessage: reason.trim(),
      });
      setSubmitting(false);
      if (convId) {
        setActionModal(null);
        setReason("");
        router.push(`/messages?c=${convId}`);
      }
      return;
    }

    const ok =
      actionModal.mode === "cancel"
        ? await cancelOrderItem(actionModal.itemId, reason)
        : await requestReturn(actionModal.orderId, actionModal.itemId, reason);
    setSubmitting(false);
    if (ok) {
      setActionModal(null);
      setReason("");
    }
  };

  const handleMessageVendor = async (opts: {
    vendorId: string;
    vendorName: string;
    orderNumber: string;
    productTitle: string;
    emergencyCancel?: boolean;
  }) => {
    const key = `${opts.orderNumber}-${opts.vendorId}-${opts.emergencyCancel ? "em" : "chat"}`;
    setOpeningChatId(key);
    const convId = await startVendorChat({
      vendorId: opts.vendorId,
      vendorName: opts.vendorName,
      orderNumber: opts.orderNumber,
      subject: opts.emergencyCancel
        ? `Emergency Cancellation Request — ${opts.orderNumber}`
        : `Order Inquiry — ${opts.orderNumber}`,
      initialMessage: opts.emergencyCancel
        ? `Hi ${opts.vendorName}, I have an urgent request to cancel "${opts.productTitle}" from order ${opts.orderNumber} (which is already confirmed). Could you please help cancel this item?`
        : undefined,
    });
    setOpeningChatId(null);
    if (convId) {
      router.push(`/messages?c=${convId}`);
    }
  };

  return (
    <StoreShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322]">
              My Orders &amp; Live Tracking
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Track packages, cancel pending items, request returns, or write verified buyer reviews
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshData()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-[#22A8E3] text-xs font-bold text-[#091322] cursor-pointer"
            >
              <RefreshCw
                className={cn(
                  "w-3.5 h-3.5 text-[#22A8E3]",
                  loading && "animate-spin"
                )}
              />
              Refresh
            </button>
            <Link
              href="/account?tab=returns"
              className="px-4 py-2.5 rounded-2xl bg-[#EFF8FD] text-[#0E89C2] text-xs font-extrabold"
            >
              Returns &amp; Cancellations
            </Link>
          </div>
        </div>

        {!currentUser ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-[#22A8E3] mx-auto" />
            <h2 className="text-base font-extrabold text-[#091322]">
              Sign in to view your orders
            </h2>
            <p className="text-xs text-slate-500">
              Sign in to view your orders, track deliveries, and manage returns.
            </p>
            <Link
              href="/auth"
              className="inline-block px-6 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Sign In
            </Link>
          </div>
        ) : myOrders.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-[#22A8E3] mx-auto" />
            <h2 className="text-base font-extrabold text-[#091322]">
              No orders placed yet
            </h2>
            <p className="text-xs text-slate-500">
              Explore SHODEPSO sellers and place your first order!
            </p>
            <Link
              href="/shop"
              className="inline-block px-6 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {myOrders
              .slice((page - 1) * ORDERS_PAGE_SIZE, page * ORDERS_PAGE_SIZE)
              .map((order) => (
                <div
                  key={order.id}
                  className="rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden"
                >
                  <div className="px-6 py-4 bg-[#091322] text-white flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div>
                        <p className="text-[10px] text-sky-200/70 uppercase font-bold">
                          Order ID
                        </p>
                        <p className="font-extrabold text-[#38BDF8]">
                          {order.orderNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-sky-200/70 uppercase font-bold">
                          Customer
                        </p>
                        <p className="font-bold">{order.customerName}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-sky-200/70 uppercase font-bold">
                          Destination
                        </p>
                        <p className="font-semibold">
                          {order.shippingAddress.city},{" "}
                          {order.shippingAddress.district}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={cn(
                          "px-3 py-1 rounded-full text-[11px] font-extrabold uppercase",
                          order.paymentStatus === "paid"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : order.paymentStatus === "rejected"
                            ? "bg-rose-500/25 text-rose-200"
                            : "bg-[#22A8E3]/25 text-[#38BDF8]"
                        )}
                      >
                        {order.paymentMethod.replace("_", " ")} •{" "}
                        {order.paymentStatus === "paid"
                          ? "Paid & Verified"
                          : order.paymentStatus === "rejected"
                          ? "Bank Slip Rejected"
                          : order.paymentMethod === "cod"
                          ? "COD Pending Collection"
                          : order.paymentStatus.replace("_", " ")}
                      </span>
                      <span className="text-sm font-extrabold tabular-nums">
                        {formatLKR(order.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActionModal({
                            mode: "complaint",
                            orderId: order.id,
                            orderNumber: order.orderNumber,
                            itemId: "",
                            productTitle: `Order ${order.orderNumber}`,
                          });
                          setReason("");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-rose-500/30 text-sky-100 text-[11px] font-bold cursor-pointer transition-colors"
                        title="Report an issue to SHODEPSO Admin"
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-[#38BDF8]" />
                        Complain to Admin
                      </button>
                    </div>
                  </div>

                  {/* Rejected Bank Slip Alert */}
                  {order.paymentMethod === "bank_transfer" &&
                    order.paymentStatus === "rejected" && (() => {
                      const allCancelled =
                        order.items.length > 0 &&
                        order.items.every((i) => i.status === "cancelled");
                      return (
                        <div className="px-6 py-3.5 bg-rose-50 border-b border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5 text-xs text-rose-900">
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-extrabold">
                                {allCancelled
                                  ? "Bank Transfer Slip Rejected — Order Automatically Cancelled"
                                  : "Bank Transfer Slip Rejected by SHODEPSO Admin"}
                              </p>
                              <p className="text-rose-700 mt-0.5">
                                <strong>Reason:</strong>{" "}
                                {order.paymentRejectionReason ||
                                  "The submitted bank transfer receipt could not be verified."}
                              </p>
                            </div>
                          </div>
                          {allCancelled ? (
                            <Link
                              href="/shop"
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-xs font-extrabold shrink-0 w-fit transition-colors"
                            >
                              Place New Order →
                            </Link>
                          ) : (
                            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shrink-0 w-fit">
                              {reuploadingOrderId === order.id ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  Uploading...
                                </>
                              ) : (
                                <>
                                  <Upload className="w-3.5 h-3.5" />
                                  Re-Upload Bank Slip
                                </>
                              )}
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                className="hidden"
                                disabled={reuploadingOrderId === order.id}
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  setReuploadingOrderId(order.id);
                                  await reuploadBankSlip(order.id, file);
                                  setReuploadingOrderId(null);
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })()}

                  <div className="divide-y divide-slate-100">
                    {order.items.map((item) => {
                      const vendor = getVendorById(item.vendorId);
                      const prod = getProductById(item.productId);
                      const isCancelled = item.status === "cancelled";
                      // Strict rule: customer can cancel ONLY before seller confirms (pending)
                      const canSelfCancel = item.status === "pending";
                      const canRequestEmergencyCancel =
                        (item.status === "confirmed" ||
                          item.status === "packed") &&
                        Boolean(vendor);
                      const hasReturn = returnRequests.some(
                        (r) =>
                          r.orderItemId === item.id && r.requestType === "return"
                      );
                      const returnDaysLeft = getReturnDaysLeft(item);
                      const canReturn =
                        item.status === "delivered" &&
                        !hasReturn &&
                        returnDaysLeft > 0;
                      const returnExpired =
                        item.status === "delivered" &&
                        !hasReturn &&
                        returnDaysLeft <= 0;
                      const currentStepIndex = STEPS.findIndex(
                        (s) => s.key === item.status
                      );

                      return (
                        <div key={item.id} className="p-6 space-y-5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                              <img
                                src={item.productImage}
                                alt={item.productTitle}
                                className="w-16 h-16 rounded-2xl object-cover bg-[#F4FAFE] shrink-0"
                              />
                              <div>
                                <p className="text-sm font-extrabold text-[#091322]">
                                  {item.productTitle}
                                </p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {item.variantLabel} • Qty {item.quantity} •{" "}
                                  <span className="font-bold text-[#091322]">
                                    {formatLKR(item.unitPrice * item.quantity)}
                                  </span>
                                </p>
                                {vendor && (
                                  <p className="text-[11px] font-bold text-[#0E89C2] inline-flex items-center gap-1 mt-1">
                                    <Package className="w-3.5 h-3.5" />
                                    Fulfilled by {vendor.storeName}
                                    {vendor.verified && (
                                      <BadgeCheck className="w-3.5 h-3.5" />
                                    )}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold uppercase",
                                  isCancelled
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-[#EFF8FD] text-[#0E89C2]"
                                )}
                              >
                                {isCancelled ? (
                                  <XCircle className="w-3.5 h-3.5" />
                                ) : item.status === "delivered" ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : item.status === "shipped" ? (
                                  <Truck className="w-3.5 h-3.5" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5" />
                                )}
                                {item.status}
                              </span>

                              {!isCancelled && prod && (
                                <Link
                                  href={`/product/${prod.slug}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold"
                                >
                                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                  Review
                                </Link>
                              )}

                              {canSelfCancel && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModal({
                                      mode: "cancel",
                                      orderId: order.id,
                                      orderNumber: order.orderNumber,
                                      itemId: item.id,
                                      productTitle: item.productTitle,
                                    });
                                    setReason("");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                                >
                                  <XCircle className="w-3 h-3" /> Cancel Order
                                </button>
                              )}

                              {canRequestEmergencyCancel && vendor && (
                                <button
                                  type="button"
                                  disabled={
                                    openingChatId ===
                                    `${order.orderNumber}-${vendor.id}-em`
                                  }
                                  onClick={() =>
                                    void handleMessageVendor({
                                      vendorId: vendor.id,
                                      vendorName: vendor.storeName,
                                      orderNumber: order.orderNumber,
                                      productTitle: item.productTitle,
                                      emergencyCancel: true,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer"
                                  title="Seller already confirmed — message store to request emergency cancellation"
                                >
                                  <MessageSquare className="w-3 h-3" />
                                  Emergency Cancel? Message Store
                                </button>
                              )}

                              {vendor && !canRequestEmergencyCancel && (
                                <button
                                  type="button"
                                  disabled={
                                    openingChatId ===
                                    `${order.orderNumber}-${vendor.id}-chat`
                                  }
                                  onClick={() =>
                                    void handleMessageVendor({
                                      vendorId: vendor.id,
                                      vendorName: vendor.storeName,
                                      orderNumber: order.orderNumber,
                                      productTitle: item.productTitle,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EFF8FD] hover:bg-[#dff2fc] text-[#0E89C2] text-[11px] font-bold cursor-pointer"
                                >
                                  <MessageSquare className="w-3 h-3" /> Chat Store
                                </button>
                              )}

                              {canReturn && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModal({
                                      mode: "return",
                                      orderId: order.id,
                                      orderNumber: order.orderNumber,
                                      itemId: item.id,
                                      productTitle: item.productTitle,
                                    });
                                    setReason("");
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#091322] text-[11px] font-bold cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Return (
                                  {returnDaysLeft}d left)
                                </button>
                              )}

                              {returnExpired && (
                                <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-400 text-[11px] font-bold">
                                  Return Closed (7 Days Passed)
                                </span>
                              )}

                              {hasReturn && (
                                <Link
                                  href="/account?tab=returns"
                                  className="px-3 py-1.5 rounded-xl bg-[#EFF8FD] text-[#0E89C2] text-[11px] font-bold"
                                >
                                  Return Requested
                                </Link>
                              )}
                            </div>
                          </div>

                          {!isCancelled && (
                            <div className="grid grid-cols-5 gap-2">
                              {STEPS.map((step, idx) => {
                                const completed = idx <= currentStepIndex;
                                return (
                                  <div key={step.key} className="space-y-1.5">
                                    <div
                                      className={cn(
                                        "h-2 rounded-full transition-all",
                                        completed
                                          ? "shodepso-cyan-gradient"
                                          : "bg-slate-100"
                                      )}
                                    />
                                    <p
                                      className={cn(
                                        "text-[10px] sm:text-[11px] font-bold text-center",
                                        completed
                                          ? "text-[#091322]"
                                          : "text-slate-400"
                                      )}
                                    >
                                      {step.label}
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

            <Pagination
              currentPage={page}
              totalItems={myOrders.length}
              pageSize={ORDERS_PAGE_SIZE}
              onPageChange={(next) => {
                setPage(next);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              itemLabel="orders"
            />
          </div>
        )}
      </div>

      {/* Cancel / Return Reason Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !submitting && setActionModal(null)}
          />
          <form
            onSubmit={handleActionSubmit}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/25 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322]">
                {actionModal.mode === "cancel"
                  ? "Cancel Order Item"
                  : actionModal.mode === "complaint"
                  ? "Submit Complaint to SHODEPSO Admin"
                  : "Request Return & Refund (7-Day Window)"}
              </h3>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              {actionModal.mode === "complaint" ? "Reference: " : "Item: "}
              <strong className="text-[#091322]">{actionModal.productTitle}</strong>
            </p>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                {actionModal.mode === "complaint" ? "Complaint Details" : "Reason"}
              </label>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  actionModal.mode === "cancel"
                    ? "e.g., Ordered by mistake, changed variant..."
                    : actionModal.mode === "complaint"
                    ? "Describe the issue with this order or seller so SHODEPSO Admin can help..."
                    : "e.g., Damaged item, wrong model delivered..."
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submitting}
                className={cn(
                  "flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold cursor-pointer disabled:opacity-60",
                  actionModal.mode === "cancel"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : actionModal.mode === "complaint"
                    ? "bg-[#091322] hover:bg-[#10203a]"
                    : "shodepso-cyan-gradient"
                )}
              >
                {submitting
                  ? "Submitting..."
                  : actionModal.mode === "cancel"
                  ? "Confirm Cancellation"
                  : actionModal.mode === "complaint"
                  ? "Send Complaint & Open Chat"
                  : "Submit Return Request"}
              </button>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
              >
                Close
              </button>
            </div>
          </form>
        </div>
      )}
    </StoreShell>
  );
}
