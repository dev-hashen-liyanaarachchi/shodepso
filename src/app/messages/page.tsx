"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageSquare, ShieldCheck } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { LiveChatPanel } from "@/components/chat/LiveChatPanel";
import { useMarketplace } from "@/context/MarketplaceContext";

function MessagesInner() {
  const { currentUser, authLoading } = useMarketplace();
  const searchParams = useSearchParams();
  const initialConversationId = searchParams.get("c");
  const initialProductId = searchParams.get("product");

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#091322] flex items-center gap-2">
            <MessageSquare className="w-7 h-7 text-[#22A8E3]" />
            Messages &amp; Support Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Chat directly with verified SHODEPSO Seller Stores or raise a live
            complaint with SHODEPSO Admin
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#EFF8FD] text-[#0E89C2] text-xs font-bold">
          <ShieldCheck className="w-4 h-4" />
          Protected Buyer Messaging
        </div>
      </div>

      {authLoading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center text-xs text-slate-400">
          Loading your inbox...
        </div>
      ) : !currentUser ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 text-center space-y-3">
          <MessageSquare className="w-10 h-10 text-[#22A8E3] mx-auto" />
          <h2 className="text-base font-extrabold text-[#091322]">
            Sign in to chat with Seller Stores &amp; SHODEPSO Admin
          </h2>
          <p className="text-xs text-slate-500">
            Keep all order discussions, emergency cancellation requests, and
            complaints safely recorded inside your account.
          </p>
          <Link
            href="/auth"
            className="inline-block px-6 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold"
          >
            Sign In
          </Link>
        </div>
      ) : (
        <LiveChatPanel
          mode="customer"
          initialConversationId={initialConversationId}
          initialProductId={initialProductId}
        />
      )}
    </div>
  );
}

export default function MessagesPage() {
  return (
    <StoreShell>
      <Suspense
        fallback={
          <div className="max-w-6xl mx-auto px-4 py-12 text-center text-xs text-slate-400">
            Loading messages...
          </div>
        }
      >
        <MessagesInner />
      </Suspense>
    </StoreShell>
  );
}
