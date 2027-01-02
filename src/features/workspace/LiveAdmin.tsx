"use client";

import {
  useState,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import CompanyFinance from "./CompanyFinance";
import {
  Check,
  Eye,
  Mail,
  Menu,
  Moon,
  Phone,
  Plus,
  Sun,
} from "lucide-react";

import CompanyPurchase from "./CompanyPurchase";

import CompanySales from "./CompanySales";

import AdminSidebar, {
  CompanyLogo,
  storeNavigation,
} from "@/components/workspace/AdminSidebar";

import {
  Modal,
  SearchBox,
  Tag,
} from "@/components/workspace/AdminKit";

import {
  signOut,
} from "@/features/auth/session";

import type {
  IMSUser,
} from "@/features/auth/contracts";

import {
  companyListSchema,
  companyPath,
  createCompany,
} from "@/services/company.service";

import {
  createStore,
  storePath,
} from "@/services/store.service";

import type {
  Company as APICompany,
} from "@/types/company.types";

import {
  storeListSchema,
} from "@/types/store.types";

import {
  LiveDashboard,
  LiveStores,
  LiveStoreTab,
  LivePeople,
} from "./LiveScreens";

import {
  CompanyEmployees,
} from "./Employees";

import type {
  Company,
} from "./demoData";

import {
  Data,
} from "./Data";

import LiveEntityForm from "./LiveEntityForm";

import LiveApprovals from "./LiveApprovals";

// =====================================================
// NAVIGATION LISTENER
// =====================================================

const watch = (callback: () => void) => {
  window.addEventListener(
    "hashchange",
    callback,
  );

  return () =>
    window.removeEventListener(
      "hashchange",
      callback,
    );
};

// =====================================================
// COMPANY LOGO
// =====================================================

function displayLogo(
  logo?: string | null,
) {
  try {
    const url = new URL(logo || "");

    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password
    ) {
      return url.href.replaceAll(
        '"',
        "%22",
      );
    }
  } catch {
    // Display default company initials.
  }

  return "";
}

// =====================================================
// COMPANY API RESPONSE TO UI FORMAT
// =====================================================

function viewCompany(
  value: APICompany,
): Company {
  return {
    id: String(value.id),

    name: value.company_name,

    code: value.company_code,

    legal: value.legal_name || "",

    email: value.email || "",

    phone: value.phone || "",

    gst: value.gst_number || "",

    pan: value.pan_number || "",

    address: value.address || "",

    city: value.city || "",

    state: value.state || "",

    pin: value.pincode || "",

    country: value.country || "India",

    logo: displayLogo(value.logo),
  };
}

// =====================================================
// SUPER ADMIN WORKSPACE
// =====================================================

export default function LiveAdmin({
  user,
}: {
  user: IMSUser;
}) {
  const router = useRouter();

  const [collapsed, collapse] =
    useState(false);

  const [mobile, showMobile] =
    useState(false);

  const [menu, toggleMenu] =
    useState(false);

  const [dark, setDark] =
    useState(false);

  const [dialog, setDialog] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [message, setMessage] =
    useState("");

  // ===================================================
  // CURRENT SCREEN
  // ===================================================

  const hash = useSyncExternalStore(
    watch,

    () =>
      window.location.hash.slice(1),

    () => "",
  );

  const [
    companyId,
    view = "",
    branchId,
    rawTab,
  ] = hash.split("/");

  const tab =
    storeNavigation.find(
      ([key]) => key === rawTab,
    )?.[0] || "overview";

  // ===================================================
  // SCREEN NAVIGATION
  // ===================================================

  function move(
    path = "companies",
  ) {
    window.location.hash = path;

    window.scrollTo(0, 0);

    toggleMenu(false);

    showMobile(false);

    setSearch("");
  }

  const newCompany =
    companyId === "new";

  // ===================================================
  // MAIN LAYOUT
  // ===================================================

  return (
    <div
      className={
        "ims " +
        (dark ? "night " : "") +
        (collapsed ? "mini " : "") +
        (mobile ? "shown" : "")
      }
    >
      {/* MOBILE NAVIGATION OVERLAY */}

      {mobile && (
        <button
          className="shade"

          aria-label="Close navigation"

          onClick={() =>
            showMobile(false)
          }
        />
      )}

      {/* FETCH ALL COMPANIES */}

      <Data
        path={companyPath()}

        schema={companyListSchema}
      >
        {(
          { companies: list },

          reloadCompanies,
        ) => {
          const companies =
            list.map(viewCompany);

          const company =
            companies.find(
              (item) =>
                item.id === companyId,
            );

          const companyPage =
            !company || newCompany;

          return (
            <>
              {/* =======================================
                  ADMIN SIDEBAR
              ======================================= */}

              <AdminSidebar
                companies={companies}

                company={company}

                companyPage={companyPage}

                view={view}

                collapsed={collapsed}

                mobile={mobile}

                menu={menu}

                onToggle={() => {
                  if (mobile) {
                    showMobile(false);
                  } else {
                    collapse(!collapsed);
                  }

                  toggleMenu(false);
                }}

                onMenu={() =>
                  toggleMenu(!menu)
                }

                onSettings={() =>
                  setDialog("settings")
                }

                onLogout={() =>
                  setDialog("logout")
                }

                move={move}
              />

              {/* =======================================
                  MAIN CONTENT
              ======================================= */}

              <main className="main">
                {/* TOP HEADER */}

                <header className="box top">
                  <button
                    className="mobileTrigger"

                    aria-label="Menu"

                    onClick={() =>
                      showMobile(true)
                    }
                  >
                    <Menu />
                  </button>

                  {/* CURRENT COMPANY */}

                  <div className="crumb">
                    {company?.name || "Companies"}
                  </div>

                  {/* GLOBAL SEARCH */}

                  <div className="global">
                    <SearchBox
                      value={search}

                      set={setSearch}

                      placeholder={
                        view === "approvals"
                          ? "Search approvals"
                          : view === "employees"
                            ? "Search employees"
                            : company
                              ? "Search stores"
                              : "Search companies"
                      }
                    />
                  </div>

                  {/* PROFILE AND THEME */}

                  <div className="row">
                    <button
                      aria-label="Toggle theme"

                      onClick={() =>
                        setDark(!dark)
                      }
                    >
                      {dark ? (
                        <Moon />
                      ) : (
                        <Sun />
                      )}
                    </button>

                    <button
                      className="profile"

                      onClick={() =>
                        setDialog("settings")
                      }
                    >
                      <i />

                      <span>
                        {user.name}

                        <small>
                          Super Admin
                        </small>
                      </span>
                    </button>
                  </div>
                </header>

                {/* =====================================
                    SCREEN CONTENT
                ===================================== */}

                <div
                  className="content"

                  key={hash}
                >
                  {/* SUCCESS MESSAGE */}

                  {message && (
                    <div
                      role="status"

                      className="row"
                    >
                      <Check />

                      {message}

                      <button
                        className="link"

                        onClick={() =>
                          setMessage("")
                        }
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {/* ===================================
                      CREATE COMPANY
                  =================================== */}

                  {newCompany ? (
                    <LiveEntityForm
                      company

                      back={() =>
                        move()
                      }

                      submit={async (form) => {
                        const result =
                          await createCompany(
                            new FormData(form),
                          );

                        setMessage(
                          result.message,
                        );

                        move(
                          result.next_action ===
                          "CREATE_STORE"

                            ? result.company.id +
                              "/add-store"

                            : result.company.id +
                              "/stores",
                        );

                        reloadCompanies();
                      }}
                    />

                  ) : companyPage ? (

                    /* =================================
                       SELECT COMPANY
                    ================================= */

                    <>
                      <h1>
                        Select a company
                      </h1>

                      <div className="companyGrid">
                        {companies
                          .filter((c) =>
                            [
                              c.name,

                              c.code,

                              c.email,

                              c.gst,
                            ]
                              .join(" ")

                              .toLowerCase()

                              .includes(
                                search
                                  .toLowerCase()
                                  .trim(),
                              ),
                          )

                          .map((c) => (
                            <article
                              className="box companyCard"

                              key={c.id}
                            >
                              {/* COMPANY INFORMATION */}

                              <div className="row">
                                <CompanyLogo c={c} />

                                <div>
                                  <h2>
                                    {c.name}
                                  </h2>

                                  <small>
                                    Company Code:{" "}

                                    {c.code}
                                  </small>
                                </div>
                              </div>

                              {/* GST NUMBER */}

                              <div>
                                <small>
                                  GSTIN
                                </small>

                                {c.gst || "—"}
                              </div>

                              {/* REGISTERED ADDRESS */}

                              <div>
                                <small>
                                  Registered Address
                                </small>

                                {[
                                  c.address,

                                  c.city,

                                  c.state,

                                  c.pin,

                                  c.country,
                                ]
                                  .filter(Boolean)
                                  .join(", ")}
                              </div>

                              {/* CONTACT DETAILS */}

                              <div className="contacts">
                                <span>
                                  <Mail />

                                  {c.email || "—"}
                                </span>

                                <span>
                                  <Phone />

                                  {c.phone || "—"}
                                </span>
                              </div>

                              {/* COMPANY ACTIONS */}

                              <div className="row">
                                <button
                                  className="btn2"

                                  disabled

                                  title="Company edit API not provided"
                                >
                                  Edit
                                </button>

                                <button
                                  className="primary"

                                  onClick={() =>
                                    move(
                                      c.id +
                                      "/stores",
                                    )
                                  }
                                >
                                  <Eye />

                                  View Company
                                </button>
                              </div>
                            </article>
                          ))}

                        {/* ADD NEW COMPANY */}

                        <button
                          className="box newCo"

                          onClick={() =>
                            move("new")
                          }
                        >
                          <i>
                            <Plus />
                          </i>

                          Add New Company
                        </button>
                      </div>
                    </>

                  ) : view === "add-store" ? (

                    /* =================================
                       CREATE STORE
                    ================================= */

                    <LiveEntityForm
                      company={false}

                      back={() =>
                        move(
                          company.id +
                          "/stores",
                        )
                      }

                      submit={async (form) => {
                        await createStore(
                          Number(company.id),

                          form,
                        );

                        setMessage(
                          "Store created successfully",
                        );

                        move(
                          company.id +
                          "/stores",
                        );
                      }}
                    />

                  ) : view === "store" ? (

                    /* =================================
                       SINGLE STORE DETAILS
                    ================================= */

                    <Data
                      path={storePath(
                        Number(company.id),
                      )}

                      schema={storeListSchema}
                    >
                      {({ stores }) => {
                        const store =
                          stores.find(
                            (s) =>
                              s.company_id ===
                                Number(company.id) &&

                              String(s.id) ===
                                branchId,
                          );

                        if (!store) {
                          return (
                            <p role="alert">
                              Store does not belong
                              to this company.
                            </p>
                          );
                        }

                        return (
                          <>
                            {/* STORE INFORMATION */}

                            <h1>
                              {store.name}
                            </h1>

                            <div className="row">
                              <span>
                                Store Code:{" "}

                                {store.code}
                              </span>

                              <span>
                                Location:{" "}

                                {store.location || "—"}
                              </span>

                              <Tag
                                label={
                                  store.status ===
                                  "ACTIVE"

                                    ? "Active"

                                    : "Inactive"
                                }
                              />
                            </div>

                            {/* =========================
                                STORE NAVIGATION TABS
                            ========================= */}

                            <nav
                              className="tabs"

                              aria-label="Store sections"
                            >
                              {storeNavigation.map(
                                ([key, label]) => (
                                  <button
                                    key={key}

                                    className={
                                      tab === key
                                        ? "primary"
                                        : ""
                                    }

                                    aria-current={
                                      tab === key
                                        ? "page"
                                        : undefined
                                    }

                                    onClick={() =>
                                      move(
                                        company.id +

                                        "/store/" +

                                        store.id +

                                        "/" +

                                        key,
                                      )
                                    }
                                  >
                                    {label}
                                  </button>
                                ),
                              )}
                            </nav>

                            {/* EXISTING STORE SCREENS */}

                            <LiveStoreTab
                              companyId={
                                Number(company.id)
                              }

                              branchId={store.id}

                              tab={tab}
                            />
                          </>
                        );
                      }}
                    </Data>

                  ) : view === "stores" || !view ? (

                    /* =================================
                       COMPANY STORE OVERVIEW
                    ================================= */

                    <LiveStores
                      companyId={
                        Number(company.id)
                      }

                      query={search}

                      move={move}
                    />

                  ) : view === "dashboard" ? (

                    /* =================================
                       COMPANY DASHBOARD
                    ================================= */

                    <LiveDashboard
                      key={company.id}

                      companyId={
                        Number(company.id)
                      }

                      move={move}
                    />

                  ) : view === "purchase" ? (

                    /* =================================
                       COMPANY PURCHASE — LIVE API
                    ================================= */

                    <CompanyPurchase
                      key={company.id}

                      companyId={
                        Number(company.id)
                      }

                      query={search}
                    />

                  ) : view === "sales" ? (

                    /* =================================
                       COMPANY SALES
                    ================================= */

                    <CompanySales
                      key={company.id}

                      companyId={company.id}

                      orderId={branchId}

                      query={search}

                      move={move}
                    />

                 ) : view === "finance" ||
    view === "receivables" ||
    view === "banks" ? (

  // ===================================================
  // COMPANY FINANCE MODULE
  // ===================================================

  <CompanyFinance
    key={company.id + "/" + view}

    companyId={Number(company.id)}

    view={view}

    query={search}

    move={move}
  />

) : view === "approvals" ? (

                    /* =================================
                       CENTRAL APPROVALS
                    ================================= */

                    <LiveApprovals
                      key={company.id}

                      companyId={
                        Number(company.id)
                      }

                      query={search}

                      move={move}
                    />

                  ) : view === "employees" ? (

                    /* =================================
                       EMPLOYEE MANAGEMENT
                    ================================= */

                    <CompanyEmployees
                      key={company.id}

                      companyId={
                        Number(company.id)
                      }

                      companyName={
                        company.name
                      }

                      active={
                        list.find(
                          (c) =>
                            String(c.id) ===
                            company.id,
                        )?.status === "ACTIVE"
                      }

                      query={search}
                    />

                  ) : view === "suppliers" ? (

                    /* =================================
                       SUPPLIER MANAGEMENT
                    ================================= */

                    <LivePeople
                      key={
                        company.id +
                        "/" +
                        view
                      }

                      companyId={
                        Number(company.id)
                      }

                      active={
                        list.find(
                          (c) =>
                            String(c.id) ===
                            company.id,
                        )?.status === "ACTIVE"
                      }

                      query={search}

                      suppliers
                    />

                  ) : (

                    /* =================================
                       FALLBACK SCREEN
                    ================================= */

                    <p>
                      Page unavailable.
                    </p>
                  )}
                </div>
              </main>
            </>
          );
        }}
      </Data>

      {/* ===============================================
          SYSTEM SETTINGS AND LOGOUT
      =============================================== */}

      {dialog && (
        <Modal
          title={
            dialog === "logout"

              ? "Log out of IMS?"

              : "System Settings"
          }

          close={() =>
            setDialog("")
          }
        >
          {dialog === "logout" ? (
            <footer>
              <button
                className="btn2"

                onClick={() =>
                  setDialog("")
                }
              >
                Cancel
              </button>

              <button
                className="primary"

                onClick={() => {
                  signOut();

                  router.replace("/login");
                }}
              >
                Log Out
              </button>
            </footer>

          ) : (
            <label className="row">
              <input
                type="checkbox"

                checked={dark}

                onChange={(event) =>
                  setDark(
                    event.target.checked,
                  )
                }
              />

              {" "}Dark mode
            </label>
          )}
        </Modal>
      )}
    </div>
  );
}