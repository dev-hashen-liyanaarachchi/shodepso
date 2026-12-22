"use client";

import React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";

/**
 * Safe, zero-XSS structured inline markdown parser:
 * Supports **bold**, *italic*, and `code` tokens cleanly.
 */
function renderInline(text: string): React.ReactNode {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(text.slice(lastIdx, match.index));
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push(
        <strong key={keyIdx++} className="font-extrabold text-[#091322]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      tokens.push(
        <em key={keyIdx++} className="italic text-slate-700">
          {raw.slice(1, -1)}
        </em>
      );
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push(
        <code
          key={keyIdx++}
          className="px-1.5 py-0.5 rounded-md bg-[#EFF8FD] text-[#0E89C2] text-[11px] font-bold"
        >
          {raw.slice(1, -1)}
        </code>
      );
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < text.length) {
    tokens.push(text.slice(lastIdx));
  }

  return tokens.length > 0 ? tokens : text;
}

export function ProductOverviewRenderer({ content }: { content: string }) {
  const lines = (content || "").replace(/\r\n/g, "\n").split("\n");

  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];
  let checkBuffer: string[] = [];
  let blockKey = 0;

  const flushBullets = () => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul
        key={`ul-${blockKey++}`}
        className="space-y-1.5 pl-1 my-2 text-xs sm:text-[13px] text-slate-600"
      >
        {bulletBuffer.map((item, i) => (
          <li key={i} className="flex items-start gap-2.5 leading-relaxed">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22A8E3] mt-2 shrink-0" />
            <span>{renderInline(item)}</span>
          </li>
        ))}
      </ul>
    );
    bulletBuffer = [];
  };

  const flushChecks = () => {
    if (checkBuffer.length === 0) return;
    blocks.push(
      <div
        key={`chk-${blockKey++}`}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2 my-3"
      >
        {checkBuffer.map((item, i) => (
          <div
            key={i}
            className="flex items-start gap-2 rounded-xl bg-[#F7FBFE] border border-[#22A8E3]/20 px-3 py-2 text-xs text-slate-700"
          >
            <CheckCircle2 className="w-4 h-4 text-[#22A8E3] shrink-0 mt-0.5" />
            <span className="leading-snug">{renderInline(item)}</span>
          </div>
        ))}
      </div>
    );
    checkBuffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      flushBullets();
      flushChecks();
      continue;
    }

    // Section Headings (### or ##)
    if (line.startsWith("### ") || line.startsWith("## ")) {
      flushBullets();
      flushChecks();
      const heading = line.replace(/^#{2,3}\s+/, "");
      blocks.push(
        <h3
          key={`h-${blockKey++}`}
          className="text-sm font-extrabold text-[#091322] pt-3 pb-1 border-b border-slate-100 flex items-center gap-2"
        >
          <span className="w-1 h-4 rounded-full bg-[#22A8E3] inline-block" />
          {renderInline(heading)}
        </h3>
      );
      continue;
    }

    // Important Notice / Warning Callout (⚠ or ! )
    if (line.startsWith("⚠ ") || line.startsWith("! ")) {
      flushBullets();
      flushChecks();
      const noteText = line.replace(/^(⚠|!)\s+/, "");
      blocks.push(
        <div
          key={`warn-${blockKey++}`}
          className="my-2.5 rounded-2xl bg-amber-50 border border-amber-200/90 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-950"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{renderInline(noteText)}</span>
        </div>
      );
      continue;
    }

    // Checkmark Highlight (✓ or [x])
    if (line.startsWith("✓ ") || line.startsWith("[x] ")) {
      flushBullets();
      checkBuffer.push(line.replace(/^(✓|\[x\])\s+/, ""));
      continue;
    }

    // Bullet List (- or • or *)
    if (line.startsWith("- ") || line.startsWith("• ") || line.startsWith("* ")) {
      flushChecks();
      bulletBuffer.push(line.replace(/^(-|•|\*)\s+/, ""));
      continue;
    }

    // Normal paragraph
    flushBullets();
    flushChecks();
    blocks.push(
      <p
        key={`p-${blockKey++}`}
        className="text-xs sm:text-[13px] text-slate-600 leading-relaxed"
      >
        {renderInline(line)}
      </p>
    );
  }

  flushBullets();
  flushChecks();

  return <div className="space-y-2">{blocks}</div>;
}
