"use client";

import {
  Building2,
  PanelLeft,
  Settings,
  LogOut,
  LayoutDashboard,
  Warehouse,
  UsersRound,
  Truck,
  Wallet,
  Landmark,
  Receipt,
  Package,
  FileText,
  ClipboardList,
  ShoppingCart,
  Banknote,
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
// COMPANY NAVIGATION
// =====================================================

export const companyNavigation = [
  ["dashboard", "Dashboard", LayoutDashboard],

  ["stores", "Store Overview", Warehouse],

  ["employees", "Employee Management", UsersRound],

  ["purchase", "Purchase", ShoppingCart],

  ["sales", "Sales", ChartNoAxesCombined],

  ["finance", "Finance", Wallet],

  ["approvals", "Approvals", ClipboardList],

  ["suppliers", "Suppliers", Truck],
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
        backgroundImage:
          'url("' + c.logo + '")',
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
        .map(w => w[0])
        .join("")
        .slice(0, 2)}
    </span>
  );
}

// =====================================================
// PROPS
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
// ADMIN SIDEBAR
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

  const isCompact = collapsed && !mobile;

  const financeActive =
    !companyPage &&
    [
      "finance",
      "receivables",
      "banks",
    ].includes(view);

  return (
    <aside
      className="side box adminSidebar"
      aria-label="Super Admin sidebar"
    >
      {/* BRAND */}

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

      {/* COMPANY SELECTOR */}

      <div className="switch">
        <span>Current Company</span>

        <button
          className="companyButton"

          aria-label="Switch company"

          aria-expanded={menu}

          aria-controls="admin-company-options"

          onClick={onMenu}
        >
          {company
            ? <CompanyLogo c={company} />
            : <Building2 />}

          <b>
            {company?.name || "Select Company"}
          </b>

          <ChevronDown />
        </button>

        {menu && (
          <div
            className="sidebarOptions"
            id="admin-company-options"
          >
            {companies.map(c => (
              <button
                key={c.id}

                onClick={() =>
                  move(c.id + "/stores")
                }
              >
                <CompanyLogo c={c} />

                <span>{c.name}</span>

                {c.id === companyPath && (
                  <Check
                    aria-label="Selected company"
                  />
                )}
              </button>
            ))}

            <button onClick={() => move()}>
              <Building2 />
              <span>All Companies</span>
            </button>

            <button onClick={() => move("new")}>
              <Plus />
              <span>Add New Company</span>
            </button>
          </div>
        )}
      </div>

      {/* MAIN NAVIGATION */}

      <nav
        aria-label="Company navigation"
        className="mainNav"
      >
        {companyNavigation.map(([id, label, Icon]) => {
          const active =
            !companyPage &&
            (
              view === id ||

              (
                id === "finance" &&
                financeActive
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
            <div
              key={id}

              style={{
                display: "grid",
                gap: 4,
              }}
            >
              <button
                title={label}

                aria-label={label}

                aria-current={
                  active &&
                  (id !== "finance" || view === "finance")
                    ? "page"
                    : undefined
                }

                className={active ? "active" : ""}

                disabled={!companyPath}

                onClick={() =>
                  move(companyPath + "/" + id)
                }
              >
                <Icon />

                <span>{label}</span>
              </button>

              {/* FINANCE SUBMENU */}

              {id === "finance" &&
                financeActive && (
                  <div
                    style={{
                      display: "grid",
                      gap: 4,

                      marginLeft:
                        isCompact ? 0 : 20,

                      paddingLeft:
                        isCompact ? 0 : 8,

                      borderLeft:
                        isCompact
                          ? "none"
                          : "1px solid var(--line)",
                    }}
                  >
                    {/* RECEIVABLES */}

                    <button
                      className={
                        view === "receivables"
                          ? "active"
                          : ""
                      }

                      title="Receivables"

                      aria-label="Receivables"

                      aria-current={
                        view === "receivables"
                          ? "page"
                          : undefined
                      }

                      onClick={() =>
                        move(
                          companyPath + "/receivables"
                        )
                      }
                    >
                      <Receipt />

                      <span>Receivables</span>
                    </button>

                    {/* PAYABLES */}

                    <button
                      disabled
                      title="Payables API pending"
                      aria-label="Payables API pending"
                    >
                      <Banknote />

                      <span>Payables</span>
                    </button>

                    {/* ALL BANKS */}

                    <button
                      className={
                        view === "banks"
                          ? "active"
                          : ""
                      }

                      title="All Banks"

                      aria-label="All Banks"

                      aria-current={
                        view === "banks"
                          ? "page"
                          : undefined
                      }

                      onClick={() =>
                        move(companyPath + "/banks")
                      }
                    >
                      <Landmark />

                      <span>All Banks</span>
                    </button>
                  </div>
                )}
            </div>
          );
        })}
      </nav>

      {/* BOTTOM NAVIGATION */}

      <nav
        className="bottom"
        aria-label="Account actions"
      >
        <button
          title="System Settings"
          aria-label="System Settings"
          onClick={onSettings}
        >
          <Settings />

          <span>System Settings</span>
        </button>

        <button
          title="Log Out"
          aria-label="Log Out"
          onClick={onLogout}
        >
          <LogOut />

          <span>Log Out</span>
        </button>
      </nav>
    </aside>
  );
}