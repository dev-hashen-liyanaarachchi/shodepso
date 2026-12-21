"use client";

import React from "react";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { CartDrawer } from "@/components/store/CartDrawer";
import { QuickViewModal } from "@/components/store/QuickViewModal";
import { CompareTray } from "@/components/store/CompareTray";
import { CommandSearchModal } from "@/components/store/CommandSearchModal";

export function StoreShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F7FBFE] overflow-x-clip">
      <StoreHeader />
      <main className="flex-1 min-w-0">{children}</main>
      <StoreFooter />
      <CartDrawer />
      <QuickViewModal />
      <CompareTray />
      <CommandSearchModal />
    </div>
  );
}
