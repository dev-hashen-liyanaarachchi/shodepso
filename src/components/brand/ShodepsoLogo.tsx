"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface ShodepsoLogoProps {
  variant?: "light" | "dark";
  showTagline?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Official SHODEPSO Brand Mark using the exact approved logo asset (/shodepso-logo.png)
 * paired with the bold italic two-tone "SHODEPSO" wordmark.
 */
export function ShodepsoLogo({
  variant = "light",
  showTagline = false,
  size = "md",
  className,
}: ShodepsoLogoProps) {
  const isDark = variant === "dark";

  const dimensions = {
    sm: { imgH: "h-6 sm:h-8", text: "text-base sm:text-xl", tagline: "text-[9px]" },
    md: { imgH: "h-8 sm:h-10", text: "text-xl sm:text-2xl", tagline: "text-[10px]" },
    lg: { imgH: "h-10 sm:h-12", text: "text-2xl sm:text-3xl", tagline: "text-xs" },
  }[size];

  return (
    <div className={cn("inline-flex items-center gap-1.5 sm:gap-2.5 select-none", className)}>
      <div
        className={cn(
          "inline-flex items-center justify-center shrink-0 transition-transform",
          isDark &&
            "bg-white/95 px-2 py-1 rounded-xl shadow-md shadow-[#22A8E3]/20 ring-1 ring-white/40"
        )}
      >
        <img
          src="/shodepso-logo.png"
          alt="SHODEPSO Logo"
          className={cn(dimensions.imgH, "w-auto object-contain")}
        />
      </div>

      {/* Wordmark */}
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold italic tracking-tight",
            dimensions.text
          )}
        >
          <span className={isDark ? "text-white" : "text-[#091322]"}>SHO</span>
          <span className="text-[#22A8E3]">DEPSO</span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "font-medium tracking-wide mt-0.5",
              dimensions.tagline,
              isDark ? "text-sky-200/80" : "text-slate-500"
            )}
          >
            Your Trusted Online Store
          </span>
        )}
      </div>
    </div>
  );
}
