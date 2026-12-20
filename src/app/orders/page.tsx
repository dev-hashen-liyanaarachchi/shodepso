"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Truck,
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
  const { orders, currentUser, getVendorById, refreshData, loading } =
    useMarketplace();
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (currentUser) {
      void refreshData();
    }
  }, [currentUser, refreshData]);

  const myOrders = currentUser
    ? orders.filter(
        (o) =>
          o.customerId === currentUser.id ||
          o.customerEmail.toLowerCase() === currentUser.email.toLowerCase() ||
          currentUser.role === "admin"
      )
    : [];

  return (
    <StoreShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322]">
              Live Order Tracking
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Track your real-time Supabase orders from checkout to doorstep delivery
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshData()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-slate-200 hover:border-[#22A8E3] text-xs font-bold text-[#091322] cursor-pointer"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5 text-[#22A8E3]", loading && "animate-spin")}
              />
              Refresh
            </button>
            <Link
              href="/shop"
              className="px-5 py-2.5 rounded-2xl bg-[#091322] text-white text-xs font-bold w-fit"
            >
              Shop Marketplace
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
              Your order history is protected by Supabase Row Level Security.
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

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "px-3 py-1 rounded-full text-[11px] font-extrabold uppercase",
                        order.paymentStatus === "paid"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-[#22A8E3]/25 text-[#38BDF8]"
                      )}
                    >
                      {order.paymentMethod.replace("_", " ")} •{" "}
                      {order.paymentStatus.replace("_", " ")}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums">
                      {formatLKR(order.total)}
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {order.items.map((item) => {
                    const vendor = getVendorById(item.vendorId);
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

                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-xs font-extrabold uppercase w-fit">
                            {item.status === "delivered" ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : item.status === "shipped" ? (
                              <Truck className="w-3.5 h-3.5" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" />
                            )}
                            {item.status}
                          </span>
                        </div>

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
    </StoreShell>
  );
}
