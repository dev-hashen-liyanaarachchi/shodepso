"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  variant?: "light" | "white" | "dark";
  size?: "sm" | "md";
  searchable?: boolean;
  icon?: React.ReactNode;
  disabled?: boolean;
  align?: "left" | "right";
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select option...",
  className,
  variant = "light",
  size = "md",
  searchable,
  icon,
  disabled = false,
  align = "left",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const shouldSearch = searchable ?? options.length >= 10;

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel || "").toLowerCase().includes(q)
    );
  }, [options, query]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.max(rect.width, 190);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 260 && rect.top > spaceBelow;
    let left = align === "right" ? rect.right - menuWidth : rect.left;
    if (left + menuWidth > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - menuWidth - 12);
    }
    if (left < 12) left = 12;

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left,
      width: menuWidth,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    updatePosition();
    if (shouldSearch) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      updatePosition();
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shouldSearch]);

  const variantClasses =
    variant === "dark"
      ? "bg-white/10 border-white/15 text-white hover:border-[#38BDF8]"
      : variant === "white"
      ? "bg-white border-slate-200 text-[#091322] hover:border-[#22A8E3]"
      : "bg-[#F7FBFE] border-slate-200 text-[#091322] hover:border-[#22A8E3]";

  const sizeClasses =
    size === "sm"
      ? "px-3 py-1.5 text-xs rounded-xl"
      : "px-3.5 py-2.5 text-xs rounded-xl";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "inline-flex items-center justify-between gap-2 border font-bold transition-all text-left cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed",
          variantClasses,
          sizeClasses,
          open &&
            (variant === "dark"
              ? "border-[#38BDF8] ring-2 ring-[#38BDF8]/25"
              : "border-[#22A8E3] ring-2 ring-[#22A8E3]/15 bg-white"),
          className
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0 flex-1">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "w-3.5 h-3.5 shrink-0 transition-transform duration-200",
            variant === "dark" ? "text-[#38BDF8]" : "text-[#0E89C2]",
            open && "rotate-180"
          )}
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp
                ? window.innerHeight - coords.top
                : undefined,
              left: coords.left,
              width: coords.width,
            }}
            className="z-[120] rounded-2xl bg-white border border-[#22A8E3]/30 shadow-2xl shadow-[#091322]/15 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {shouldSearch && (
              <div className="p-2 border-b border-slate-100 bg-[#F7FBFE]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#22A8E3] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full rounded-xl bg-white border border-slate-200 pl-8 pr-2.5 py-1.5 text-xs font-semibold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                  />
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-[11px] font-semibold text-slate-400">
                  No matching options
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={opt.disabled}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        if (opt.disabled) return;
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                        isSelected
                          ? "bg-[#091322] text-white font-extrabold"
                          : "text-[#091322] font-semibold hover:bg-[#EFF8FD] hover:text-[#0E89C2]"
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span
                            className={cn(
                              "block text-[10px] truncate",
                              isSelected ? "text-sky-200/80" : "text-slate-400"
                            )}
                          >
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
