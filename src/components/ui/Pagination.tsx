"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  className?: string;
}

export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "items",
  className,
}: PaginationProps) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const getVisiblePages = (): (number | "dots")[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "dots")[] = [1];
    if (safePage > 3) pages.push("dots");
    const from = Math.max(2, safePage - 1);
    const to = Math.min(totalPages - 1, safePage + 1);
    for (let i = from; i <= to; i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push("dots");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3.5 rounded-2xl bg-white border border-slate-200/80 shadow-xs",
        className
      )}
    >
      <p className="text-xs font-medium text-slate-500 tabular-nums">
        Showing{" "}
        <span className="font-extrabold text-[#091322]">
          {start}–{end}
        </span>{" "}
        of <span className="font-extrabold text-[#091322]">{totalItems}</span>{" "}
        {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7FBFE] hover:border-[#22A8E3] hover:text-[#0E89C2] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-[#091322] transition-all cursor-pointer"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        <div className="flex items-center gap-1">
          {getVisiblePages().map((entry, idx) =>
            entry === "dots" ? (
              <span
                key={`dots-${idx}`}
                className="px-2 text-xs font-bold text-slate-400 select-none"
              >
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                onClick={() => onPageChange(entry)}
                className={cn(
                  "min-w-[32px] h-8 px-2 rounded-xl text-xs font-extrabold tabular-nums transition-all cursor-pointer",
                  entry === safePage
                    ? "shodepso-cyan-gradient text-white shadow-sm shadow-[#22A8E3]/30"
                    : "text-slate-600 hover:bg-[#EFF8FD] hover:text-[#091322]"
                )}
              >
                {entry}
              </button>
            )
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-[#F7FBFE] hover:border-[#22A8E3] hover:text-[#0E89C2] disabled:opacity-40 disabled:pointer-events-none text-xs font-bold text-[#091322] transition-all cursor-pointer"
          aria-label="Next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
