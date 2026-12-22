"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Package,
  ShieldCheck,
  Sparkles,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { useMarketplace } from "@/context/MarketplaceContext";
import { Order, PaymentMethod } from "@/types/marketplace";
import {
  calculateMultiVendorCartShipping,
  getActiveShippingZones,
} from "@/lib/shipping";
import { cn, formatLKR } from "@/lib/utils";

export default function CheckoutPage() {
  const {
    authLoading,
    cart,
    cartSubtotal,
    currentUser,
    settings,
    shippingZones,
    products,
    vendors,
    getProductById,
    getVendorById,
    placeOrder,
    notify,
  } = useMarketplace();

  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("+94 77 ");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState<string>("Colombo");
  const [postalCode, setPostalCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [bankSlipFile, setBankSlipFile] = useState<File | null>(null);
  const [bankSlipPreview, setBankSlipPreview] = useState<string | null>(null);
  const [bankSlipError, setBankSlipError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (currentUser) {
      setCustomerName((prev) => prev || currentUser.name);
      setCustomerEmail((prev) => prev || currentUser.email);
      if (currentUser.phone) setCustomerPhone(currentUser.phone);
      if (currentUser.defaultAddress) {
        setStreet((prev) => prev || currentUser.defaultAddress?.street || "");
        setCity((prev) => prev || currentUser.defaultAddress?.city || "");
        if (currentUser.defaultAddress.district) {
          setDistrict(currentUser.defaultAddress.district);
        }
        setPostalCode(
          (prev) => prev || currentUser.defaultAddress?.postalCode || ""
        );
      } else if (currentUser.city) {
        setCity((prev) => prev || currentUser.city || "");
      }
    }
  }, [currentUser]);

  const activeZones = getActiveShippingZones(shippingZones);
  const shippingSummary = calculateMultiVendorCartShipping({
    cart,
    products,
    vendors,
    district,
    zones: shippingZones,
    settings,
  });
  const shippingFee = shippingSummary.totalShipping;
  const grandTotal = cartSubtotal + shippingFee;

  const groupedByVendor = cart.reduce<Record<string, typeof cart>>(
    (acc, item) => {
      if (!acc[item.vendorId]) acc[item.vendorId] = [];
      acc[item.vendorId].push(item);
      return acc;
    },
    {}
  );

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    if (paymentMethod === "card") {
      notify(
        "Card / PayHere online payments are coming soon. Please select Cash on Delivery or Bank Transfer.",
        "warning"
      );
      return;
    }

    if (paymentMethod === "bank_transfer" && !bankSlipFile) {
      setBankSlipError(
        "Please upload your Bank Transfer slip (image or PDF) before placing your order."
      );
      notify(
        "Bank slip is required! Please upload your transfer receipt first.",
        "warning"
      );
      return;
    }

    setBankSlipError("");
    setSubmitting(true);
    const order = await placeOrder({
      customerName,
      customerEmail,
      customerPhone,
      street,
      city,
      district,
      postalCode,
      paymentMethod,
      bankSlipFile: paymentMethod === "bank_transfer" ? bankSlipFile : null,
      shippingFee,
    });
    setSubmitting(false);
    if (order) {
      setPlacedOrder(order);
    }
  };

  if (authLoading) {
    return (
      <StoreShell>
        <div className="max-w-xl mx-auto px-4 py-20 text-center">
          <Loader2 className="w-8 h-8 text-[#22A8E3] animate-spin mx-auto" />
        </div>
      </StoreShell>
    );
  }

  if (!currentUser) {
    return (
      <StoreShell>
        <div className="max-w-md mx-auto px-4 py-16">
          <div className="rounded-[32px] bg-white border border-[#22A8E3]/25 p-8 text-center shadow-xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#091322] text-[#38BDF8] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#091322]">
              Sign In Required for Checkout
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              To protect your orders, escrow payments, and live tracking, please
              sign in or create a free SHODEPSO account before checking out.
            </p>
            <div className="flex justify-center gap-2.5 pt-2">
              <Link
                href="/auth"
                className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
              >
                Sign In / Register
              </Link>
              <Link
                href="/shop"
                className="px-5 py-3 rounded-2xl bg-slate-100 text-[#091322] text-xs font-bold"
              >
                Continue Browsing
              </Link>
            </div>
          </div>
        </div>
      </StoreShell>
    );
  }

  if (placedOrder) {
    return (
      <StoreShell>
        <div className="max-w-2xl mx-auto px-4 py-14">
          <div className="rounded-[32px] bg-white border border-[#22A8E3]/30 p-8 sm:p-10 text-center shadow-xl">
            <div className="w-16 h-16 rounded-3xl shodepso-cyan-gradient text-white flex items-center justify-center mx-auto mb-5 shadow-lg shadow-[#22A8E3]/30">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <span className="px-3 py-1 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-xs font-extrabold">
              Order Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322] mt-3">
              Thank You, {placedOrder.customerName}!
            </h1>
            <p className="text-sm text-slate-500 mt-2">
              Your order{" "}
              <span className="font-extrabold text-[#091322]">
                {placedOrder.orderNumber}
              </span>{" "}
              has been saved to Supabase and routed to your verified sellers.
            </p>

            <div className="mt-6 rounded-2xl bg-[#F7FBFE] border border-slate-200 p-4 text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Order Total</span>
                <span className="font-extrabold text-[#091322] tabular-nums">
                  {formatLKR(placedOrder.total)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Method</span>
                <span className="font-bold uppercase text-[#0E89C2]">
                  {placedOrder.paymentMethod.replace("_", " ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Delivery To</span>
                <span className="font-semibold text-[#091322]">
                  {placedOrder.shippingAddress.city},{" "}
                  {placedOrder.shippingAddress.district}
                </span>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/orders"
                className="px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold inline-flex items-center gap-2"
              >
                Track Live Order Status <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/shop"
                className="px-6 py-3 rounded-2xl bg-[#EFF8FD] text-[#091322] text-xs font-bold"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </StoreShell>
    );
  }

  return (
    <StoreShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-7">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322]">
            Secure Multi-Vendor Checkout
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Islandwide delivery with Cash on Delivery or Bank Transfer (R2
            Receipt Upload) — Card Payments Coming Soon
          </p>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200 p-14 text-center">
            <p className="text-base font-extrabold text-[#091322]">
              Your checkout cart is empty
            </p>
            <Link
              href="/shop"
              className="mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-2xl shodepso-cyan-gradient text-white text-xs font-extrabold"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handlePlaceOrder}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8"
          >
            {/* Left Shipping & Payment */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#22A8E3]" />
                  1. Islandwide Shipping Address
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Full Name
                    </label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Recipient full name"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Mobile Number
                    </label>
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Email Address
                    </label>
                    <input
                      required
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Street Address / Apartment
                    </label>
                    <input
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="House No, Street Name"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      City / Town
                    </label>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Colombo 05"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      District (ETA: {shippingSummary.zone.eta})
                    </label>
                    <select
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    >
                      {activeZones.map((z) => (
                        <option key={z.district} value={z.district}>
                          {z.district} — Base {formatLKR(z.baseFee)} ({z.eta})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Postal Code
                    </label>
                    <input
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="00500"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method */}
              <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#22A8E3]" />
                  2. Payment Method
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    {
                      id: "cod" as const,
                      title: "Cash on Delivery",
                      sub: "Pay courier at doorstep",
                      icon: Banknote,
                      comingSoon: false,
                    },
                    {
                      id: "bank_transfer" as const,
                      title: "Bank Transfer",
                      sub: "Bank slip upload required",
                      icon: Building2,
                      comingSoon: false,
                    },
                    {
                      id: "card" as const,
                      title: "Card / PayHere",
                      sub: "Visa, Mastercard, LankaQR",
                      icon: CreditCard,
                      comingSoon: true,
                    },
                  ].map((method) => {
                    const Icon = method.icon;
                    const active =
                      !method.comingSoon && paymentMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        disabled={method.comingSoon}
                        onClick={() => {
                          if (method.comingSoon) return;
                          setPaymentMethod(method.id);
                          setBankSlipError("");
                        }}
                        className={cn(
                          "relative p-4 rounded-2xl border-2 text-left transition-all",
                          method.comingSoon
                            ? "border-slate-200 bg-slate-50/80 opacity-70 cursor-not-allowed"
                            : active
                            ? "border-[#22A8E3] bg-[#EFF8FD] cursor-pointer"
                            : "border-slate-200 hover:border-slate-300 bg-white cursor-pointer"
                        )}
                      >
                        {method.comingSoon && (
                          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#091322] text-[#38BDF8] text-[9px] font-extrabold uppercase tracking-wider">
                            <Sparkles className="w-2.5 h-2.5" />
                            Coming Soon
                          </span>
                        )}
                        <Icon
                          className={cn(
                            "w-5 h-5 mb-2",
                            active ? "text-[#0E89C2]" : "text-slate-400"
                          )}
                        />
                        <p className="text-xs font-extrabold text-[#091322]">
                          {method.title}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {method.comingSoon
                            ? "Online card gateway launching soon"
                            : method.sub}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "bank_transfer" && (
                  <div
                    className={cn(
                      "rounded-2xl border p-4 space-y-3 transition-colors",
                      bankSlipError
                        ? "bg-rose-50/60 border-rose-300"
                        : "bg-[#F7FBFE] border-[#22A8E3]/25"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs space-y-1 text-slate-700">
                        <p className="font-extrabold text-[#091322]">
                          SHODEPSO Escrow Bank Account
                        </p>
                        <p>Commercial Bank of Ceylon — Kollupitiya Branch</p>
                        <p>
                          Account No:{" "}
                          <span className="font-extrabold">1000849201</span> •
                          Name:{" "}
                          <span className="font-bold">SHODEPSO Marketplace</span>
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-extrabold uppercase shrink-0">
                        Slip Required *
                      </span>
                    </div>

                    {bankSlipFile ? (
                      <div className="flex items-center justify-between gap-3 rounded-xl bg-white border border-emerald-300 p-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {bankSlipPreview ? (
                            <img
                              src={bankSlipPreview}
                              alt="Bank slip preview"
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                              <CheckCircle2 className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-emerald-700">
                              ✓ Bank Receipt Attached
                            </p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {bankSlipFile.name}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setBankSlipFile(null);
                            setBankSlipPreview(null);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          title="Remove bank slip"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <label
                        className={cn(
                          "flex flex-col items-center justify-center gap-1.5 border-2 border-dashed rounded-xl p-4 bg-white cursor-pointer hover:bg-[#EFF8FD] transition-colors text-center",
                          bankSlipError
                            ? "border-rose-400"
                            : "border-[#22A8E3]/40"
                        )}
                      >
                        <Upload
                          className={cn(
                            "w-5 h-5",
                            bankSlipError ? "text-rose-500" : "text-[#22A8E3]"
                          )}
                        />
                        <span className="text-xs font-extrabold text-[#091322]">
                          Click to Upload Bank Transfer Receipt *
                        </span>
                        <span className="text-[10px] text-slate-400">
                          PNG, JPG or PDF • Verified by SHODEPSO Admin via
                          Cloudflare R2
                        </span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setBankSlipFile(f);
                            setBankSlipPreview(
                              f && f.type.startsWith("image/")
                                ? URL.createObjectURL(f)
                                : null
                            );
                            if (f) setBankSlipError("");
                          }}
                        />
                      </label>
                    )}

                    {bankSlipError && (
                      <p className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {bankSlipError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Right Summary */}
            <div className="lg:col-span-5">
              <div className="sticky top-28 rounded-3xl bg-white border border-slate-200/80 p-6 shadow-sm space-y-5">
                <h2 className="text-base font-extrabold text-[#091322]">
                  Order Summary ({Object.keys(groupedByVendor).length} Seller
                  Package{Object.keys(groupedByVendor).length === 1 ? "" : "s"})
                </h2>

                <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                  {Object.entries(groupedByVendor).map(
                    ([vendorId, items], idx) => {
                      const vendor = getVendorById(vendorId);
                      const parcel = shippingSummary.perStore.find(
                        (p) => p.vendorId === vendorId
                      );
                      return (
                        <div
                          key={vendorId}
                          className="rounded-2xl border border-slate-200 overflow-hidden"
                        >
                          <div className="px-3.5 py-2 bg-[#F7FBFE] border-b border-slate-100 flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#091322] inline-flex items-center gap-1 truncate">
                              <Package className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                              Pkg {idx + 1}: {vendor?.storeName}
                              {vendor?.verified && (
                                <BadgeCheck className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                              )}
                            </span>
                            <span className="text-[10px] font-extrabold text-[#0E89C2] whitespace-nowrap">
                              {parcel
                                ? parcel.shippingFee === 0
                                  ? `${parcel.modeLabel} • FREE`
                                  : `${parcel.modeLabel} • ${formatLKR(parcel.shippingFee)}`
                                : shippingSummary.zone.eta}
                            </span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {items.map((item) => {
                              const product = getProductById(item.productId);
                              if (!product) return null;
                              return (
                                <div
                                  key={`${item.productId}-${item.selectedVariant}`}
                                  className="p-3 flex items-center gap-3 text-xs"
                                >
                                  <img
                                    src={product.images[0]}
                                    alt={product.title}
                                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <p className="font-bold text-[#091322] truncate">
                                      {product.title}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                      {item.selectedVariant} × {item.quantity}
                                    </p>
                                  </div>
                                  <span className="font-extrabold text-[#091322] tabular-nums">
                                    {formatLKR(product.price * item.quantity)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-[#091322] tabular-nums">
                      {formatLKR(cartSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Delivery ({district})</span>
                    <span className="font-extrabold text-[#0E89C2]">
                      {shippingFee === 0 ? "FREE" : formatLKR(shippingFee)}
                    </span>
                  </div>
                  <div className="flex justify-between text-base font-extrabold text-[#091322] pt-3 border-t border-slate-100">
                    <span>Total Payable</span>
                    <span className="tabular-nums text-[#0E89C2]">
                      {formatLKR(grandTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-sm font-extrabold shadow-lg shadow-[#22A8E3]/25 hover:brightness-105 transition-all cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processing Order...
                    </>
                  ) : (
                    `Confirm & Place Order (${formatLKR(grandTotal)})`
                  )}
                </button>

                <p className="text-[11px] text-center text-slate-400 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#22A8E3]" />
                  Protected by SHODEPSO Multi-Vendor Escrow Guarantee
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </StoreShell>
  );
}
