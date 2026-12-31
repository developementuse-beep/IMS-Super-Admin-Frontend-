"use client";

import {
  Building2,
  PanelLeft,
  Settings,
  LogOut,
  LayoutDashboard,
  Warehouse,
  UsersRound,
  Package,
  FileText,
  ClipboardList,
  ClipboardCheck,
  ShoppingCart,
  Banknote,
  Truck,
  ChartNoAxesCombined,
  ChevronDown,
  Plus,
  Check,
} from "lucide-react";

import { Brand } from "./Sidebar";

import type {
  Company,
} from "@/features/workspace/demoData";

// =====================================================
// COMPANY SIDEBAR NAVIGATION
// =====================================================

export const companyNavigation = [
  [
    "dashboard",
    "Dashboard",
    LayoutDashboard,
  ],

  [
    "stores",
    "Store Overview",
    Warehouse,
  ],

  [
    "employees",
    "Employee Management",
    UsersRound,
  ],

  [
    "purchase",
    "Purchase",
    ShoppingCart,
  ],

  [
    "sales",
    "Sales",
    ChartNoAxesCombined,
  ],

  [
    "approvals",
    "Approvals",
    ClipboardCheck,
  ],

  [
    "suppliers",
    "Suppliers",
    Truck,
  ],
] as const;

// =====================================================
// STORE NAVIGATION
// =====================================================

export const storeNavigation = [
  ["overview", "Overview", LayoutDashboard],

  ["inventory", "Inventory", Package],

  ["rfq", "RFQ", FileText],

  ["grn", "GRN", ClipboardList],

  ["purchase", "Purchase", ShoppingCart],

  ["sales", "Sales", Banknote],

  ["reports", "Reports", ChartNoAxesCombined],
] as const;

// =====================================================
// COMPANY LOGO
// =====================================================

export function CompanyLogo({
  c,
}: {
  c: Company;
}) {
  return c.logo ? (
    <span
      className="companyLogo"
      style={{
        backgroundImage: 'url("' + c.logo + '")',
      }}
      aria-hidden="true"
    />
  ) : (
    <span
      className="companyLogo letter"
      aria-hidden="true"
    >
      {c.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)}
    </span>
  );
}

// =====================================================
// SIDEBAR PROPS
// =====================================================

type Props = {
  companies: Company[];

  company?: Company;

  view: string;

  companyPage: boolean;

  collapsed: boolean;

  mobile: boolean;

  menu: boolean;

  onToggle: () => void;

  onMenu: () => void;

  onSettings: () => void;

  onLogout: () => void;

  move: (path?: string) => void;
};

// =====================================================
// SUPER ADMIN SIDEBAR
// =====================================================

export default function AdminSidebar({
  companies,
  company,
  view,
  companyPage,
  collapsed,
  mobile,
  menu,
  onToggle,
  onMenu,
  onSettings,
  onLogout,
  move,
}: Props) {
  const companyPath = company?.id;

  const isCompact =
    collapsed && !mobile;

  return (
    <aside
      className="side box adminSidebar"
      aria-label="Super Admin sidebar"
    >
      {/* ===============================================
          IMS LOGO AND SIDEBAR TOGGLE
      =============================================== */}

      <div className="between">
        <button
          aria-label="Select a company"
          onClick={() => move()}
        >
          <Brand compact={isCompact} />
        </button>

        <button
          className="collapse"
          aria-label={
            isCompact
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          aria-expanded={!isCompact}
          title={
            isCompact
              ? "Expand sidebar"
              : "Collapse sidebar"
          }
          onClick={onToggle}
        >
          <PanelLeft />
        </button>
      </div>

      {/* ===============================================
          CURRENT COMPANY
      =============================================== */}

      <div className="switch">
        <span>
          Current Company
        </span>

        <button
          className="companyButton"
          aria-label="Switch company"
          aria-expanded={menu}
          aria-controls="admin-company-options"
          onClick={onMenu}
        >
          {company ? (
            <CompanyLogo c={company} />
          ) : (
            <Building2 />
          )}

          <b>
            {company?.name || "Select Company"}
          </b>

          <ChevronDown />
        </button>

        {/* COMPANY DROPDOWN */}

        {menu && (
          <div
            className="sidebarOptions"
            id="admin-company-options"
          >
            {companies.map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  move(c.id + "/stores")
                }
              >
                <CompanyLogo c={c} />

                <span>
                  {c.name}
                </span>

                {c.id === companyPath && (
                  <Check aria-label="Selected company" />
                )}
              </button>
            ))}

            {/* ALL COMPANIES */}

            <button
              onClick={() => move()}
            >
              <Building2 />

              <span>
                All Companies
              </span>
            </button>

            {/* ADD NEW COMPANY */}

            <button
              onClick={() =>
                move("new")
              }
            >
              <Plus />

              <span>
                Add New Company
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ===============================================
          MAIN SIDEBAR NAVIGATION
      =============================================== */}

      <nav
        aria-label="Company navigation"
        className="mainNav"
      >
        {companyNavigation.map(
          ([id, label, Icon]) => {
            const active =
              !companyPage &&
              (
                view === id ||

                (
                  id === "dashboard" &&
                  !view
                ) ||

                (
                  id === "stores" &&
                  [
                    "store",
                    "add-store",
                    "edit-store",
                  ].includes(view)
                )
              );

            return (
              <button
                key={id}
                title={label}
                aria-label={label}
                aria-current={
                  active
                    ? "page"
                    : undefined
                }
                className={
                  active
                    ? "active"
                    : ""
                }
                disabled={!companyPath}
                onClick={() =>
                  move(
                    companyPath + "/" + id
                  )
                }
              >
                {/* MODULE SPECIFIC ICON */}

                <Icon />

                <span>
                  {label}
                </span>
              </button>
            );
          }
        )}
      </nav>

      {/* ===============================================
          BOTTOM NAVIGATION
      =============================================== */}

      <nav
        className="bottom"
        aria-label="Account actions"
      >
        {/* SYSTEM SETTINGS */}

        <button
          title="System Settings"
          aria-label="System Settings"
          onClick={onSettings}
        >
          <Settings />

          <span>
            System Settings
          </span>
        </button>

        {/* LOGOUT */}

        <button
          title="Log Out"
          aria-label="Log Out"
          onClick={onLogout}
        >
          <LogOut />

          <span>
            Log Out
          </span>
        </button>
      </nav>
    </aside>
  );
}