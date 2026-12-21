"use client";

import React from "react";
import {
  BadgeCheck,
  Banknote,
  Check,
  Clock,
  XCircle,
} from "lucide-react";
import { ReturnRequestStatus } from "@/types/marketplace";
import { cn } from "@/lib/utils";

interface ReturnStatusChainProps {
  status: ReturnRequestStatus;
  requestType: "return" | "cancellation";
  compact?: boolean;
}

export function ReturnStatusChain({
  status,
  requestType,
  compact = false,
}: ReturnStatusChainProps) {
  // Cancellation uses a clean 2-step chain
  if (requestType === "cancellation") {
    const steps = [
      {
        key: "requested",
        label: "Requested",
        sub: "Order cancel logged",
        icon: Clock,
        state: "done" as const,
      },
      {
        key: "cancelled",
        label: "Cancelled",
        sub: "Confirmed & stock restored",
        icon: XCircle,
        state: "done" as const,
      },
    ];

    return (
      <div
        className={cn(
          "w-full pt-3 mt-1 border-t border-slate-200/70",
          compact && "pt-2.5"
        )}
      >
        <div className="flex items-center">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <React.Fragment key={step.key}>
                <div className="flex items-center gap-2 shrink-0">
                  <div
                    className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-all",
                      idx === 1
                        ? "bg-rose-500 text-white shadow-sm shadow-rose-500/25"
                        : "bg-[#091322] text-[#38BDF8]"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-[11px] font-extrabold text-[#091322]">
                      {step.label}
                    </p>
                    {!compact && (
                      <p className="text-[10px] text-slate-400 hidden sm:block">
                        {step.sub}
                      </p>
                    )}
                  </div>
                </div>
                {idx < steps.length - 1 && (
                  <div className="flex-1 mx-3 h-1.5 rounded-full bg-gradient-to-r from-[#091322] to-rose-500" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  // Return Request 3-Step Visual Chain: Pending -> Approved (or Rejected) -> Refunded
  const isRejected = status === "rejected";
  const stepIndex =
    status === "pending"
      ? 0
      : status === "approved"
      ? 1
      : status === "refunded"
      ? 2
      : 1; // rejected stops at step 1

  const steps = [
    {
      key: "pending",
      label: "Pending",
      sub: "Request received",
      icon: Clock,
      state:
        stepIndex > 0
          ? ("done" as const)
          : ("current" as const),
    },
    {
      key: isRejected ? "rejected" : "approved",
      label: isRejected ? "Rejected" : "Approved",
      sub: isRejected ? "Return declined" : "Verified by store",
      icon: isRejected ? XCircle : BadgeCheck,
      state: isRejected
        ? ("rejected" as const)
        : stepIndex > 1
        ? ("done" as const)
        : stepIndex === 1
        ? ("current" as const)
        : ("disabled" as const),
    },
    {
      key: "refunded",
      label: "Refunded",
      sub: isRejected ? "Not applicable" : "Amount settled",
      icon: Banknote,
      state:
        !isRejected && stepIndex >= 2
          ? ("completed_final" as const)
          : ("disabled" as const),
    },
  ];

  return (
    <div
      className={cn(
        "w-full pt-3.5 mt-1 border-t border-slate-200/70",
        compact && "pt-3"
      )}
    >
      <div className="flex items-center">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          const isDisabled = step.state === "disabled";
          const isCurrent = step.state === "current";
          const isDone = step.state === "done";
          const isFinalDone = step.state === "completed_final";
          const isStepRejected = step.state === "rejected";

          // Line between idx and idx+1
          const lineActive =
            idx === 0
              ? stepIndex >= 1
              : idx === 1
              ? !isRejected && stepIndex >= 2
              : false;

          return (
            <React.Fragment key={step.key}>
              <div
                className={cn(
                  "flex items-center gap-2 shrink-0 transition-all",
                  isDisabled && "opacity-45 grayscale select-none"
                )}
              >
                <div
                  className={cn(
                    "w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shrink-0 transition-all",
                    isFinalDone &&
                      "bg-emerald-500 text-white shadow-md shadow-emerald-500/30",
                    isDone &&
                      "shodepso-cyan-gradient text-white shadow-sm shadow-[#22A8E3]/30",
                    isCurrent &&
                      "shodepso-cyan-gradient text-white ring-4 ring-[#22A8E3]/20 shadow-md shadow-[#22A8E3]/30",
                    isStepRejected &&
                      "bg-rose-500 text-white ring-4 ring-rose-500/20 shadow-sm",
                    isDisabled &&
                      "bg-slate-100 border border-dashed border-slate-300 text-slate-400"
                  )}
                >
                  {isDone ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                </div>

                <div className="leading-tight">
                  <div className="flex items-center gap-1">
                    <p
                      className={cn(
                        "text-[11px] font-extrabold",
                        isDisabled
                          ? "text-slate-400"
                          : isStepRejected
                          ? "text-rose-600"
                          : isFinalDone
                          ? "text-emerald-700"
                          : "text-[#091322]",
                        isRejected && idx === 2 && "line-through"
                      )}
                    >
                      {step.label}
                    </p>
                    {isCurrent && (
                      <span className="hidden md:inline-block px-1.5 py-0.2 rounded-full bg-[#EFF8FD] text-[#0E89C2] text-[9px] font-extrabold uppercase">
                        Now
                      </span>
                    )}
                  </div>
                  {!compact && (
                    <p className="text-[10px] text-slate-400 hidden sm:block">
                      {step.sub}
                    </p>
                  )}
                </div>
              </div>

              {idx < steps.length - 1 && (
                <div className="flex-1 mx-2 sm:mx-3 h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      lineActive
                        ? isRejected && idx === 0
                          ? "w-full bg-gradient-to-r from-[#22A8E3] to-rose-500"
                          : idx === 1
                          ? "w-full bg-gradient-to-r from-[#22A8E3] to-emerald-500"
                          : "w-full shodepso-cyan-gradient"
                        : "w-0"
                    )}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
