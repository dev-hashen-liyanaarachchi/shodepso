"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Store,
  Upload,
  User,
  UserPlus,
} from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn } from "@/lib/utils";

function AuthContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab =
    searchParams.get("tab") === "seller"
      ? "seller"
      : searchParams.get("tab") === "signup"
      ? "signup"
      : "signin";

  const { currentUser, signIn, signUp, applyAsVendor } = useMarketplace();

  const [tab, setTab] = useState<"signin" | "signup" | "seller">(initialTab);
  const [busy, setBusy] = useState(false);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);

  // Sign In state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Sign Up state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("+94 77 ");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // Seller onboarding state
  const [storeName, setStoreName] = useState("");
  const [ownerName, setOwnerName] = useState(currentUser?.name || "");
  const [sellerEmail, setSellerEmail] = useState(currentUser?.email || "");
  const [sellerPhone, setSellerPhone] = useState(currentUser?.phone || "+94 77 ");
  const [city, setCity] = useState("Colombo");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [submittedStore, setSubmittedStore] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setInfoNotice(null);
    const res = await signIn(email, password);
    setBusy(false);
    if (res.ok) {
      if (res.role === "admin") router.push("/admin");
      else if (res.role === "vendor") router.push("/seller");
      else router.push("/");
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setInfoNotice(null);
    const res = await signUp({
      fullName,
      email: regEmail,
      password: regPassword,
      phone,
    });
    setBusy(false);
    if (res.ok) {
      if (res.message) {
        setInfoNotice(res.message);
      } else {
        router.push("/");
      }
    }
  };

  const handleSellerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeName.trim()) return;
    setBusy(true);
    const v = await applyAsVendor({
      storeName,
      ownerName: ownerName || currentUser?.name || "",
      email: sellerEmail || currentUser?.email || "",
      phone: sellerPhone,
      city,
      tagline,
      description,
      logoFile,
    });
    setBusy(false);
    if (v) {
      setSubmittedStore(v.storeName);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-[32px] overflow-hidden shadow-2xl border border-[#22A8E3]/25 bg-white">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 shodepso-hero-bg text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <ShodepsoLogo variant="dark" showTagline size="md" />
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-8 leading-tight">
              Live Multi-Vendor{" "}
              <span className="text-gradient-cyan-light">
                Commerce Account
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-3 leading-relaxed">
              Secured by Supabase Authentication, PostgreSQL Row Level Security,
              and Cloudflare R2 edge media storage.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 space-y-2 text-xs text-sky-100/80">
            <p className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0" />
              Real customer order history &amp; live tracking
            </p>
            <p className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#38BDF8] shrink-0" />
              Apply as a verified seller &amp; upload to Cloudflare R2
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10">
          <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-[#EFF8FD] mb-7">
            <button
              type="button"
              onClick={() => setTab("signin")}
              className={cn(
                "py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                tab === "signin"
                  ? "bg-[#091322] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#091322]"
              )}
            >
              <User className="w-3.5 h-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("signup")}
              className={cn(
                "py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                tab === "signup"
                  ? "bg-[#091322] text-white shadow-sm"
                  : "text-slate-600 hover:text-[#091322]"
              )}
            >
              <UserPlus className="w-3.5 h-3.5" /> Register
            </button>
            <button
              type="button"
              onClick={() => setTab("seller")}
              className={cn(
                "py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                tab === "seller"
                  ? "shodepso-cyan-gradient text-white shadow-sm"
                  : "text-slate-600 hover:text-[#091322]"
              )}
            >
              <Store className="w-3.5 h-3.5" /> Sell
            </button>
          </div>

          {infoNotice && (
            <div className="mb-4 p-3.5 rounded-2xl bg-[#EFF8FD] border border-[#22A8E3]/30 text-xs font-semibold text-[#091322]">
              {infoNotice}
            </div>
          )}

          {/* SIGN IN */}
          {tab === "signin" && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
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
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-4 py-2.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-2xl shodepso-cyan-gradient text-white text-sm font-extrabold shadow-lg shadow-[#22A8E3]/25 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Sign In to SHODEPSO <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* SIGN UP */}
          {tab === "signup" && (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Full Name
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Hashen Liyanaarachchi"
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Mobile Number
                  </label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Password (min 6 chars)
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3.5 rounded-2xl bg-[#091322] hover:bg-[#22A8E3] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    Create SHODEPSO Account <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* BECOME A SELLER */}
          {tab === "seller" &&
            (!currentUser ? (
              <div className="rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 p-6 text-center space-y-3">
                <Store className="w-8 h-8 text-[#22A8E3] mx-auto" />
                <h2 className="text-base font-extrabold text-[#091322]">
                  Sign In First to Open Your Store
                </h2>
                <p className="text-xs text-slate-500">
                  Create a free SHODEPSO account or sign in so your store is linked
                  securely to your verified profile.
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setTab("signin")}
                    className="px-4 py-2 rounded-xl bg-[#091322] text-white text-xs font-bold cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("signup")}
                    className="px-4 py-2 rounded-xl shodepso-cyan-gradient text-white text-xs font-bold cursor-pointer"
                  >
                    Register Free
                  </button>
                </div>
              </div>
            ) : submittedStore ? (
              <div className="text-center py-8 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#22A8E3] mx-auto" />
                <h2 className="text-xl font-extrabold text-[#091322]">
                  Store Registered!
                </h2>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  <strong>{submittedStore}</strong> has been saved to Supabase.
                  {currentUser.role === "admin"
                    ? " Because you are an Admin, it was auto-approved!"
                    : " Once Super Admin approves your store, you can start publishing products."}
                </p>
                <div className="flex justify-center gap-2">
                  <Link
                    href="/seller"
                    className="px-5 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
                  >
                    Open Seller Center
                  </Link>
                  {currentUser.role === "admin" && (
                    <Link
                      href="/admin"
                      className="px-5 py-2.5 rounded-xl bg-[#091322] text-white text-xs font-bold"
                    >
                      Admin Panel
                    </Link>
                  )}
                </div>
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
                      placeholder="e.g., TechZone Lanka"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 block mb-1">
                      Owner Full Name
                    </label>
                    <input
                      required
                      value={ownerName || currentUser.name}
                      onChange={(e) => setOwnerName(e.target.value)}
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
                      value={sellerEmail || currentUser.email}
                      onChange={(e) => setSellerEmail(e.target.value)}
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
                      placeholder="e.g., Genuine Tech & Gadgets"
                      className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">
                    Store Logo (Uploads to Cloudflare R2)
                  </label>
                  <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#22A8E3]/40 rounded-xl p-3 bg-[#F7FBFE] cursor-pointer hover:bg-[#EFF8FD] text-xs font-bold text-[#091322]">
                    <Upload className="w-4 h-4 text-[#22A8E3]" />
                    <span>{logoFile ? logoFile.name : "Select Store Logo (PNG / JPG / WebP)"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                    />
                  </label>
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
                    placeholder="Describe your products & warranty..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3.5 py-2.5 text-xs font-semibold"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-3.5 rounded-2xl bg-[#091322] hover:bg-[#22A8E3] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Submit Seller Application"
                  )}
                </button>
              </form>
            ))}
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
