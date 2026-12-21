"use client";

import React from "react";
import { CheckCircle2, Info, AlertTriangle } from "lucide-react";
import { useMarketplace } from "@/context/MarketplaceContext";
import { cn } from "@/lib/utils";

export function ToastViewport() {
  const { toasts } = useMarketplace();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 sm:top-5 right-3 sm:right-5 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-1.5rem)] sm:w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            "pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-2xl border backdrop-blur-md transition-all",
            toast.type === "success" &&
              "bg-[#091322]/95 text-white border-[#22A8E3]/40",
            toast.type === "info" &&
              "bg-white/95 text-[#091322] border-[#22A8E3]/30",
            toast.type === "warning" &&
              "bg-amber-950/95 text-amber-50 border-amber-400/40"
          )}
        >
          {toast.type === "success" && (
            <CheckCircle2 className="w-5 h-5 text-[#38BDF8] shrink-0" />
          )}
          {toast.type === "info" && (
            <Info className="w-5 h-5 text-[#22A8E3] shrink-0" />
          )}
          {toast.type === "warning" && (
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <span className="leading-snug">{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
