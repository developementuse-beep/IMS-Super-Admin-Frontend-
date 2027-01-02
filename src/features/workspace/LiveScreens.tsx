"use client";

import {
  LiveStoreTab as ExistingStoreTab,
} from "./LiveScreensBase";

import LiveSales from "./LiveSales";

// =====================================================
// PRESERVE ALL EXISTING SCREENS
// =====================================================

export * from "./LiveScreensBase";

// =====================================================
// STORE TAB MANAGEMENT
// =====================================================

export function LiveStoreTab({
  companyId,
  branchId,
  tab,
}: {
  companyId: number;
  branchId: number;
  tab: string;
}) {
  // ===================================================
  // LIVE SALES API
  // ===================================================

  if (tab === "sales") {
    return (
      <LiveSales
        key={companyId + "/" + branchId}
        companyId={companyId}
        branchId={branchId}
      />
    );
  }

  // ===================================================
  // ALL OTHER EXISTING STORE TABS
  // ===================================================

  return (
    <ExistingStoreTab
      companyId={companyId}
      branchId={branchId}
      tab={tab}
    />
  );
}