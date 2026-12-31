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
// UPDATED STORE TAB MANAGEMENT
// =====================================================

export function LiveStoreTab(props: {
  companyId: number;
  branchId: number;
  tab: string;
}) {
  // LIVE SALES API

  if (props.tab === "sales") {
    return (
      <LiveSales
        key={
          props.companyId +
          "/" +
          props.branchId
        }
        companyId={props.companyId}
        branchId={props.branchId}
      />
    );
  }

  // ALL OTHER EXISTING STORE TABS

  return (
    <ExistingStoreTab {...props} />
  );
}