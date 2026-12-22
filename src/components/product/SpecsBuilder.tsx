"use client";

import React from "react";
import { Plus, Sliders, X } from "lucide-react";

export interface SpecRow {
  uid: string;
  key: string;
  value: string;
}

const SPEC_PRESETS = [
  { key: "Brand", placeholder: "e.g., Samsung / Apple / Nike" },
  { key: "Model", placeholder: "e.g., PM1643a / Air Jordan 4" },
  { key: "Capacity / Storage", placeholder: "e.g., 3.84TB / 256GB" },
  { key: "Interface / Connectivity", placeholder: "e.g., SAS 12Gb/s / Bluetooth 5.3" },
  { key: "Material", placeholder: "e.g., Mesh & Rubber / Titanium" },
  { key: "Country of Origin", placeholder: "e.g., South Korea / Vietnam" },
  { key: "Box Contents", placeholder: "e.g., Device, Cable, Manual" },
  { key: "Compatibility", placeholder: "e.g., Enterprise Servers / iOS & Android" },
];

export const ITEM_CONDITIONS = [
  "Brand New",
  "Seller Refurbished",
  "Manufacturer Refurbished",
  "Open Box",
  "Used – Like New",
] as const;

export function specsRecordToRows(specs?: Record<string, string>): SpecRow[] {
  if (!specs) return [];
  const skip = new Set(["condition", "warranty", "dispatch"]);
  return Object.entries(specs)
    .filter(([k, v]) => !skip.has(k.toLowerCase()) && String(v || "").trim())
    .map(([key, value], idx) => ({
      uid: `spec-${idx}-${key}`,
      key,
      value: String(value),
    }));
}

export function specRowsToRecord(rows: SpecRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const k = r.key.trim();
    const v = r.value.trim();
    if (k && v) out[k] = v;
  }
  return out;
}

export function SpecsBuilder({
  condition,
  onConditionChange,
  rows,
  onChange,
}: {
  condition: string;
  onConditionChange: (next: string) => void;
  rows: SpecRow[];
  onChange: (next: SpecRow[]) => void;
}) {
  const addSpec = (presetKey = "") => {
    if (
      presetKey &&
      rows.some((r) => r.key.trim().toLowerCase() === presetKey.toLowerCase())
    ) {
      return;
    }
    onChange([
      ...rows,
      {
        uid: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        key: presetKey,
        value: "",
      },
    ]);
  };

  return (
    <div className="rounded-2xl bg-[#F7FBFE] border border-[#22A8E3]/25 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-extrabold text-[#091322] inline-flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5 text-[#22A8E3]" />
          Technical Specifications &amp; Condition
        </label>
        <button
          type="button"
          onClick={() => addSpec("")}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#091322] hover:bg-[#22A8E3] text-white text-[10px] font-extrabold cursor-pointer transition-colors"
        >
          <Plus className="w-3 h-3" /> Add Custom Spec
        </button>
      </div>

      {/* Item Condition Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1">
            Item Condition
          </label>
          <select
            value={condition}
            onChange={(e) => onConditionChange(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#091322]"
          >
            {ITEM_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-600 block mb-1">
            Quick Add Common Specs
          </label>
          <div className="flex flex-wrap gap-1">
            {SPEC_PRESETS.slice(0, 6).map((preset) => {
              const exists = rows.some(
                (r) =>
                  r.key.trim().toLowerCase() === preset.key.toLowerCase()
              );
              return (
                <button
                  key={preset.key}
                  type="button"
                  disabled={exists}
                  onClick={() => addSpec(preset.key)}
                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#22A8E3] text-[10px] font-bold text-[#091322] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  + {preset.key.split(" / ")[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dynamic Key -> Value Rows */}
      {rows.length === 0 ? (
        <p className="text-[11px] text-slate-500 bg-white rounded-xl px-3 py-2 border border-dashed border-slate-200">
          Click a quick preset above (Brand, Model, Storage, Interface...) or{" "}
          <strong>+ Add Custom Spec</strong> to build a professional
          specification table for buyers.
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={row.uid}
              className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl border border-slate-200/80"
            >
              <input
                value={row.key}
                onChange={(e) =>
                  onChange(
                    rows.map((r) =>
                      r.uid === row.uid ? { ...r, key: e.target.value } : r
                    )
                  )
                }
                placeholder="Spec Name (e.g., Read Speed)"
                className="col-span-5 rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-1.5 text-xs font-extrabold text-[#091322]"
              />
              <input
                value={row.value}
                onChange={(e) =>
                  onChange(
                    rows.map((r) =>
                      r.uid === row.uid ? { ...r, value: e.target.value } : r
                    )
                  )
                }
                placeholder="Spec Value (e.g., 2100 MB/s)"
                className="col-span-6 rounded-lg border border-slate-200 bg-[#F7FBFE] px-2.5 py-1.5 text-xs font-semibold text-[#091322]"
              />
              <button
                type="button"
                onClick={() => onChange(rows.filter((r) => r.uid !== row.uid))}
                className="col-span-1 p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                title="Remove spec"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
