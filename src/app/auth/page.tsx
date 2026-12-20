"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ShieldCheck, Store, User } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { UserRole } from "@/types/marketplace";
import { cn } from "@/lib/utils";

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "seller" ? "seller" : "signin";

  const { signInDemoOrSupabase, applyAsVendor, switchDemoRole } = useMarketplace();

  const [tab, setTab] = useState<"signin" | "seller">(initialTab);
  const [email, setEmail] = useState("kasun.perera@gmail.com");
  const [password, setPassword] = useState("shodepso2026");
  const [role, setRole] = useState<UserRole>("customer");

  // Seller onboarding fields
  const [storeName, setStoreName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [sellerEmail, setSellerEmail] = useState("");
  const [sellerPhone, setSellerPhone] = useState("+94 77 ");
  const [city, setCity] = useState("Colombo");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [submittedStore, setSubmittedStore] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInDemoOrSupabase(email, password, role);
    if (role === "admin") router.push("/admin");
    else if (role === "vendor") router.push("/seller");
    else router.push("/");
  };

  const handleSellerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) return;
    const v = applyAsVendor({
      storeName,
      ownerName,
      email: sellerEmail,
      phone: sellerPhone,
      city,
      tagline,
      description,
    });
    setSubmittedStore(v.storeName);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-[32px] overflow-hidden shadow-2xl border border-[#22A8E3]/25 bg-white">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 shodepso-hero-bg text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <ShodepsoLogo variant="dark" showTagline size="md" />
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-8 leading-tight">
              One Platform.{" "}
              <span className="text-gradient-cyan">Shoppers, Sellers &amp; Admins.</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
              Sign in with Supabase Auth or jump directly into any live role session to
              experience SHODEPSO&apos;s end-to-end multi-vendor workflow.
            </p>
          </div>

          <div className="mt-8 space-y-2.5 pt-6 border-t border-white/10">
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
              1-Click Instant Demo Access
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  switchDemoRole("customer");
                  router.push("/");
                }}
                className="py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-bold transition-colors cursor-pointer"
              >
                Buyer
              </button>
              <button
                type="button"
                onClick={() => {
                  switchDemoRole("vendor");
                  router.push("/seller");
                }}
                className="py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-bold transition-colors cursor-pointer"
              >
                Seller
              </button>
              <button
                type="button"
                onClick={() => {
                  switchDemoRole("admin");
                  router.push("/admin");
                }}
                className="py-2 rounded-xl bg-white/10 hover:bg-[#22A8E3] text-xs font-bold transition-colors cursor-pointer"
              >
                Admin
              </button>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10">
          <div className="flex gap-2 p-1.5 rounded-2xl bg-[#EFF8FD] mb-7">
            <button
              type="button"
              onClick={() => setTab("signin")}
              className={cn(
                "flex-1 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                tab === "signin"
                  ? "bg-[#091322] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#091322]"
              )}
            >
              <User className="w-3.5 h-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("seller")}
              className={cn(
                "flex-1 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                tab === "seller"
                  ? "shodepso-cyan-gradient text-white shadow-sm"
                  : "text-slate-600 hover:text-[#091322]"
              )}
            >
              <Store className="w-3.5 h-3.5" /> Become a Seller
            </button>
          </div>

          {tab === "signin" ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Account Role
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["customer", "vendor", "admin"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={cn(
                        "py-2.5 rounded-xl text-xs font-bold capitalize border cursor-pointer",
                        role === r
                          ? "bg-[#EFF8FD] border-[#22A8E3] text-[#0E89C2]"
                          : "border-slate-200 text-slate-600"
                      )}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-4 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Password
                </label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-4 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-sm font-extrabold shadow-lg shadow-[#22A8E3]/25 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                Continue to SHODEPSO <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5 pt-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22A8E3]" />
                Powered by Supabase Auth &amp; Row-Level Security
              </p>
            </form>
          ) : submittedStore ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#EFF8FD] text-[#22A8E3] flex items-center justify-center mx-auto">
                <Store className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-extrabold text-[#091322]">
                Application Submitted!
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                <strong>{submittedStore}</strong> is now in the Super Admin Approval Queue.
                Jump into the Admin Panel to approve it instantly and see it live!
              </p>
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="px-6 py-3 rounded-2xl bg-[#091322] text-white text-xs font-extrabold cursor-pointer"
              >
                Review in Admin Panel
              </button>
            </div>
          ) : (
            <form onSubmit={handleSellerSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Store Name
                  </label>
                  <input
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g., NovaTech Colombo"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Owner Full Name
                  </label>
                  <input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Business Email
                  </label>
                  <input
                    required
                    type="email"
                    value={sellerEmail}
                    onChange={(e) => setSellerEmail(e.target.value)}
                    placeholder="sales@yourstore.lk"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    required
                    value={sellerPhone}
                    onChange={(e) => setSellerPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    City
                  </label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Store Tagline
                  </label>
                  <input
                    required
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="e.g., Genuine Gadgets & Accessories"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  About Your Business
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell buyers what you specialize in..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-2xl bg-[#091322] hover:bg-[#22A8E3] text-white text-sm font-extrabold transition-colors cursor-pointer"
              >
                Submit Seller Application
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <StoreShell>
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
        <AuthContent />
      </Suspense>
    </StoreShell>
  );
}
