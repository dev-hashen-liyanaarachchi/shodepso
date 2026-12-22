"use client";

import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  Bold,
  CheckCircle2,
  Eye,
  Heading,
  Italic,
  List,
  Pencil,
} from "lucide-react";
import { ProductOverviewRenderer } from "@/components/product/ProductOverviewRenderer";
import { cn } from "@/lib/utils";

export function RichOverviewEditor({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [mode, setMode] = useState<"write" | "preview">("write");
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const applyFormat = (
    type: "bold" | "italic" | "heading" | "bullet" | "check" | "warning"
  ) => {
    setMode("write");
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const selected = value.slice(start, end);

    let insertion = "";
    if (type === "bold") {
      insertion = `**${selected || "Bold Highlight"}**`;
    } else if (type === "italic") {
      insertion = `*${selected || "Italic text"}*`;
    } else if (type === "heading") {
      const prefix = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
      insertion = `${prefix}### ${selected || "Key Features"}\n`;
    } else if (type === "bullet") {
      const prefix = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
      if (selected.includes("\n")) {
        insertion =
          prefix +
          selected
            .split("\n")
            .map((l) => (l.trim() ? `- ${l.trim()}` : ""))
            .join("\n");
      } else {
        insertion = `${prefix}- ${selected || "Feature detail"}`;
      }
    } else if (type === "check") {
      const prefix = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
      insertion = `${prefix}✓ ${selected || "Verified feature highlight"}`;
    } else if (type === "warning") {
      const prefix = start > 0 && value[start - 1] !== "\n" ? "\n" : "";
      insertion = `${prefix}⚠ ${selected || "Important compatibility or warranty note"}`;
    }

    const next = value.slice(0, start) + insertion + value.slice(end);
    onChange(next);

    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const cursor = start + insertion.length;
        textareaRef.current.setSelectionRange(cursor, cursor);
      }
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      {/* Toolbar */}
      <div className="px-2.5 py-2 bg-[#F7FBFE] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: "heading", label: "Heading", icon: Heading },
            { id: "bold", label: "Bold", icon: Bold },
            { id: "italic", label: "Italic", icon: Italic },
            { id: "bullet", label: "Bullet", icon: List },
            { id: "check", label: "Highlight", icon: CheckCircle2 },
            { id: "warning", label: "Notice", icon: AlertTriangle },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() =>
                  applyFormat(
                    btn.id as
                      | "bold"
                      | "italic"
                      | "heading"
                      | "bullet"
                      | "check"
                      | "warning"
                  )
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#EFF8FD] border border-slate-200/80 hover:border-[#22A8E3] text-[10px] font-extrabold text-[#091322] cursor-pointer transition-colors"
                title={btn.label}
              >
                <Icon className="w-3 h-3 text-[#22A8E3]" />
                <span className="hidden sm:inline">{btn.label}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-extrabold">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={cn(
              "px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer",
              mode === "write"
                ? "bg-[#091322] text-white"
                : "text-slate-600 hover:text-[#091322]"
            )}
          >
            <Pencil className="w-2.5 h-2.5" /> Write
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={cn(
              "px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer",
              mode === "preview"
                ? "bg-[#22A8E3] text-white"
                : "text-slate-600 hover:text-[#091322]"
            )}
          >
            <Eye className="w-2.5 h-2.5" /> Preview
          </button>
        </div>
      </div>

      {mode === "write" ? (
        <textarea
          ref={textareaRef}
          rows={5}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            placeholder ||
            "### Key Highlights\n✓ **100% Genuine** with official warranty\n- High-speed performance\n⚠ Important compatibility note..."
          }
          className="w-full px-3.5 py-2.5 text-xs font-medium text-[#091322] bg-white focus:outline-none leading-relaxed"
        />
      ) : (
        <div className="p-4 min-h-[128px] bg-white">
          {value.trim() ? (
            <ProductOverviewRenderer content={value} />
          ) : (
            <p className="text-xs text-slate-400">
              Start writing your product overview to preview how buyers will see
              it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
