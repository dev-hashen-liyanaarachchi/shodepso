"use client";

import React from "react";
import Link from "next/link";
import {
  BadgePercent,
  Headphones,
  RefreshCcw,
  ShieldCheck,
  Store,
  ArrowUpRight,
} from "lucide-react";
import { ShodepsoLogo } from "@/components/brand/ShodepsoLogo";
import { useMarketplace } from "@/context/MarketplaceContext";

export function StoreFooter() {
  const { settings, currentUser } = useMarketplace();

  const trustPillars = [
    {
      icon: ShieldCheck,
      title: "Secure Payments",
      subtitle: "100% Buyer Protection",
    },
    {
      icon: Headphones,
      title: "24/7 Customer Support",
      subtitle: "Colombo Local Care Team",
    },
    {
      icon: RefreshCcw,
      title: "Easy Returns & Refunds",
      subtitle: "7-Day Hassle-Free Claim",
    },
    {
      icon: BadgePercent,
      title: "Best Prices Always",
      subtitle: "Verified Multi-Vendor Deals",
    },
  ];

  return (
    <footer className="mt-20">
      {/* Signature SHODEPSO Trust Ribbon + Curved Dark Brand Strip */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#EFF8FD] border border-[#22A8E3]/20 shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-4 p-6 lg:p-7">
              {trustPillars.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-white shadow-sm border border-[#22A8E3]/20 flex items-center justify-center text-[#22A8E3] shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-[#091322] leading-tight">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-tight">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Signature Midnight Navy + Cyan Wave Brand Block */}
            <div className="lg:col-span-4 relative bg-[#091322] text-white p-6 lg:p-7 lg:rounded-l-[48px] border-t-4 lg:border-t-0 lg:border-l-4 border-[#22A8E3] flex items-center justify-center lg:justify-end">
              <ShodepsoLogo variant="dark" showTagline size="md" />
            </div>
          </div>
        </div>
      </div>

      {/* Main Deep Navy Footer */}
      <div className="bg-[#091322] text-slate-300 mt-10 pt-14 pb-10 border-t border-[#22A8E3]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-white/10">
            <div className="space-y-4">
              <ShodepsoLogo variant="dark" showTagline size="sm" />
              <p className="text-xs text-slate-400 leading-relaxed">
                Sri Lanka&apos;s next-generation multi-vendor marketplace connecting
                shoppers with verified local brands, express islandwide shipping, and
                transparent seller guarantees.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href="/seller"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#22A8E3]/15 text-[#38BDF8] hover:bg-[#22A8E3] hover:text-white text-xs font-bold transition-colors"
                >
                  <Store className="w-3.5 h-3.5" />
                  Become a Vendor
                </Link>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                Marketplace
              </h4>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link href="/shop" className="hover:text-[#38BDF8] transition-colors">
                    Explore All Products
                  </Link>
                </li>
                <li>
                  <Link href="/shop?flash=true" className="hover:text-[#38BDF8] transition-colors">
                    Live Flash Drops
                  </Link>
                </li>
                <li>
                  <Link href="/stores" className="hover:text-[#38BDF8] transition-colors">
                    Verified Sellers Directory
                  </Link>
                </li>
                <li>
                  <Link href="/orders" className="hover:text-[#38BDF8] transition-colors">
                    Track Your Package
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                Portals & Tools
              </h4>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link
                    href="/seller"
                    className="inline-flex items-center gap-1 hover:text-[#38BDF8] transition-colors"
                  >
                    Vendor Seller Center <ArrowUpRight className="w-3 h-3" />
                  </Link>
                </li>
                {currentUser?.role === "admin" && (
                  <li>
                    <Link
                      href="/admin"
                      className="inline-flex items-center gap-1 hover:text-[#38BDF8] transition-colors"
                    >
                      Super Admin Console <ArrowUpRight className="w-3 h-3" />
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/auth" className="hover:text-[#38BDF8] transition-colors">
                    Sign In / Register
                  </Link>
                </li>
                <li>
                  <Link href="/checkout" className="hover:text-[#38BDF8] transition-colors">
                    Multi-Vendor Checkout
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white mb-4">
                Customer Care
              </h4>
              <div className="space-y-2 text-xs text-slate-400">
                <p>Hotline: <span className="text-white font-semibold">{settings.supportPhone}</span></p>
                <p>Email: <span className="text-white font-semibold">{settings.supportEmail}</span></p>
                <p>Islandwide Express: Colombo, Kandy, Galle, Jaffna & all 25 Districts</p>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
            <p>© {new Date().getFullYear()} SHODEPSO Multi-Vendor Marketplace. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <span>
                Developed by{" "}
                <span className="text-slate-300 font-semibold">
                  Hash Software Solutions
                </span>
              </span>
              <span className="text-[#38BDF8] font-semibold">COD • Bank Transfer • Card Ready</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
