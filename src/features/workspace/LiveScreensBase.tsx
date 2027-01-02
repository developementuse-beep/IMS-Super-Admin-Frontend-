"use client";

import {
  Fragment,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  Cards,
  GridTable,
  Modal,
  SearchBox,
  Tag,
} from "@/components/workspace/AdminKit";

import { Data } from "./Data";
import Employees from "./Employees";

import {
  dashboardSchema,
  overviewSchema,
  inventorySchema,
  rfqSchema,
  grnSchema,
  purchaseSchema,
  invoiceSchema,
  recordSchema,
  type ChartData,
} from "@/types/screen.types";

import {
  dashboardPath,
  tabPath,
  recordPath,
  review,
  convertPurchase,
  invoicePath,
  invoiceDownload,
  downloadRFQ,
  downloadGRN,
  purchaseExport,
} from "@/services/screen.service";

import {
  storePath,
  storeOverviewPath,
} from "@/services/store.service";

import {
  storeListSchema,
  storeOverviewSchema,
  type Store,
} from "@/types/store.types";

// =====================================================
// COMMON HELPERS
// =====================================================

const display = (value: unknown): string =>
  value == null || value === ""
    ? "—"
    : typeof value === "object"
      ? "—"
      : String(value);

// Shorten GRN numbers for display only.
const shortGRN = (value: unknown): string =>
  display(value).replace(
    /^(GRN-\d{4}-[A-F0-9]{8})-.*$/i,
    "$1",
  );

const rupees = (
  value: string | number | null | undefined,
) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      });

const dateLabel = (value?: string | null) =>
  value ? value.slice(0, 10) : "—";

type Scope = {
  company: { id: number };
  store: { branchId: number };
};

const matches = (
  data: Scope,
  companyId: number,
  branchId: number,
) =>
  data.company.id === companyId &&
  data.store.branchId === branchId;

const wrongScope = (
  <p role="alert">
    Unexpected company or store response.
  </p>
);

type Move = (path: string) => void;

// =====================================================
// SELECT COMPONENT
// =====================================================

function Select({
  label,
  value,
  values,
  change,
}: {
  label: string;
  value: string;
  values: [string, string][];
  change: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {values.map(([key, title]) => (
          <option key={key} value={key}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
}

// =====================================================
// PAGINATION
// =====================================================

function Pages({
  page,
  totalPages,
  change,
}: {
  page: number;
  totalPages: number;
  change: (page: number) => void;
}) {
  return (
    <div className="between">
      <button
        className="btn2"
        disabled={page <= 1}
        onClick={() => change(page - 1)}
      >
        Previous
      </button>

      <small>
        Page {page} of {Math.max(1, totalPages)}
      </small>

      <button
        className="btn2"
        disabled={page >= totalPages}
        onClick={() => change(page + 1)}
      >
        Next
      </button>
    </div>
  );
}

// =====================================================
// ACTION BUTTON
// =====================================================

export function Action({
  label,
  run,
}: {
  label: string;
  run: () => Promise<unknown>;
}) {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <div>
      <button
        className="btn2"
        disabled={busy}
        onClick={async () => {
          if (lock.current) return;

          lock.current = true;

          setBusy(true);
          setError("");

          try {
            await run();
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Request failed.",
            );
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        {busy ? "Please wait…" : label}
      </button>

      {error && (
        <small role="alert">{error}</small>
      )}
    </div>
  );
}

// =====================================================
// COMMON GRN DOWNLOAD DROPDOWN
// =====================================================

export function GrnDownloadMenu({
  companyId,
  branchId,
  grnId,
  grnNumber,
  canDownloadInvoice,
  invoiceFileName,
}: {
  companyId: number;
  branchId: number;
  grnId: string;
  grnNumber: string;
  canDownloadInvoice: boolean;
  invoiceFileName?: string | null;
}) {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  return (
    <div
      style={{
        flexShrink: 0,
        width: "max-content",
      }}
    >
      <select
        className="btn2"

        aria-label={
          "Download documents for " + grnNumber
        }

        value=""

        disabled={busy}

        style={{
          width: "auto",
          minWidth: 140,
          maxWidth: "none",
          minHeight: 40,
          marginTop: 0,
          display: "block",
          padding: "8px 12px",
          appearance: "auto",
          cursor: busy ? "wait" : "pointer",
          whiteSpace: "nowrap",
        }}

        onChange={async (e) => {

          const choice = e.target.value;

          if (lock.current) return;

          if (
            choice !== "invoice" &&
            choice !== "grn"
          ) return;

          if (
            choice === "invoice" &&
            !canDownloadInvoice
          ) return;

          lock.current = true;

          setBusy(true);

          setError("");

          try {

            // DOWNLOAD ORIGINAL SUPPLIER INVOICE

            if (choice === "invoice") {

              await invoiceDownload(
                grnId,
                invoiceFileName || "invoice.pdf",
              );

            } else {

              // DOWNLOAD DYNAMIC GRN PDF

              await downloadGRN(
                companyId,
                branchId,
                grnId,
                grnNumber,
              );

            }

          } catch (e) {

            setError(
              e instanceof Error
                ? e.message
                : "Download failed.",
            );

          } finally {

            lock.current = false;

            setBusy(false);

          }
        }}
      >
        <option value="" disabled>
          {busy ? "Downloading..." : "Download"}
        </option>

        <option
          value="invoice"
          disabled={!canDownloadInvoice}
        >
          Download Invoice
        </option>

        <option value="grn">
          Download GRN
        </option>
      </select>

      {error && (
        <small
          role="alert"

          style={{
            display: "block",
            maxWidth: 240,
            whiteSpace: "normal",
            color: "#b42318",
            marginTop: 4,
          }}
        >
          {error}
        </small>
      )}
    </div>
  );
}

// =====================================================
// DASHBOARD CHARTS
// =====================================================

function Charts({ data }: { data: ChartData }) {
  const rows = data.inventoryManagement.data;

  const max = Math.max(
    4,
    Math.ceil(
      Math.max(
        0,
        ...rows.flatMap((r) => [
          r.stockIn,
          r.stockOut,
        ]),
      ) / 4,
    ) * 4,
  );

  const status = data.stockStatus.data;

  const counts = [
    "In Stock",
    "Low Stock",
    "Out of Stock",
  ].map(
    (label) =>
      status.find((s) => s.label === label)?.count ?? 0,
  );

  const total = counts.reduce(
    (sum, x) => sum + x,
    0,
  );

  const percent = (n: number) =>
    total ? (n * 100) / total : 0;

  return (
    <div className="charts">
      <section className="box">
        <h2>Inventory management</h2>

        <div className="between legend">
          <small>
            Unit: {display(data.inventoryManagement.uom)}
          </small>

          <span>
            <em /> Stock In
            <em /> Stock Out
          </span>
        </div>

        <div className="chart">
          <div className="scale">
            {[4, 3, 2, 1, 0].map((n) => (
              <span key={n}>
                {(max * n) / 4}
              </span>
            ))}
          </div>

          {rows.map((r, i) => (
            <div
              key={i}
              title={
                r.label +
                ": " +
                r.stockIn +
                " in / " +
                r.stockOut +
                " out"
              }
            >
              <b
                style={{
                  height:
                    (r.stockIn / max) * 100 + "%",
                }}
              />

              <b
                style={{
                  height:
                    (r.stockOut / max) * 100 + "%",
                }}
              />

              <small>{r.label}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="box">
        <h2>Stock Status</h2>

        <div className="donuts">
          <div
            className="donut"
            style={{
              background: total
                ? "conic-gradient(var(--accent) " +
                  percent(counts[0]) +
                  "%,#ff9128 0 " +
                  percent(counts[0] + counts[1]) +
                  "%,#ff4046 0)"
                : "var(--line)",
            }}
          />

          <div>
            {counts.map((n, i) => (
              <div className="keyLine" key={i}>
                <em
                  style={{
                    background: [
                      "var(--accent)",
                      "#ff9128",
                      "#ff4046",
                    ][i],
                  }}
                />

                {
                  [
                    "In Stock",
                    "Low Stock",
                    "Out of Stock",
                  ][i]
                }

                <span>{n}</span>

                <small>
                  {percent(n).toFixed(1)}%
                </small>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// =====================================================
// CHART FILTERS
// =====================================================

function ChartTools({
  period,
  uom,
  units,
  changePeriod,
  changeUom,
}: {
  period: string;
  uom: string;
  units: string[];
  changePeriod: (v: string) => void;
  changeUom: (v: string) => void;
}) {
  return (
    <div className="row">
      <Select
        label="Period"
        value={period}
        values={[
          ["weekly", "Weekly"],
          ["monthly", "Monthly"],
        ]}
        change={changePeriod}
      />

      <Select
        label="Unit"
        value={uom}
        values={[
          ["", "Default"],
          ...units.map(
            (u) => [u, u] as [string, string],
          ),
        ]}
        change={changeUom}
      />
    </div>
  );
}

// =====================================================
// COMPLETE COMPANY DASHBOARD
// =====================================================

export function LiveDashboard({
  companyId,
  move,
}: {
  companyId: number;
  move: Move;
}) {
  const [period, setPeriod] = useState("weekly");
  const [uom, setUom] = useState("");

  return (
    <>
      <div className="between">
        <h1>Dashboard</h1>

        <button
          className="primary"
          onClick={() =>
            move(companyId + "/add-store")
          }
        >
          Add Store
        </button>
      </div>

      <Data
        path={dashboardPath(
          companyId,
          period,
          uom,
        )}
        schema={dashboardSchema}
        refreshMs={30000}
      >
        {({ data }) =>
          data.company.id !== companyId ? (
            wrongScope
          ) : (
            <>
              <div className="dashboard-summary">
                <Cards
                  data={[
                    [
                      "Total Stores",
                      data.summary.totalStores,
                    ],

                    [
                      "Total No. of Items (Realtime)",
                      data.summary.totalItems ?? "—",
                    ],

                    [
                      "Total Quantity (Realtime)",
                      data.summary.totalQuantity ?? "—",
                    ],

                    [
                      "Inventory Value",
                      rupees(data.summary.inventoryValue),
                    ],

                    [
                      "Pending RFQs",
                      data.summary.pendingRFQs,
                    ],

                    ["Pending SOs", "—"],
                  ]}
                />

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: "6px",
                    marginTop: "10px",
                    fontSize: "11px",
                    color: "var(--muted)",
                  }}
                >
                  <span
                    style={{
                      width: "7px",
                      height: "7px",
                      borderRadius: "50%",
                      backgroundColor: "#22c55e",
                      display: "inline-block",
                    }}
                  />

                  Realtime · Auto-refresh every 30 seconds
                </div>
              </div>

              <ChartTools
                period={period}
                uom={uom}
                units={
                  data.inventoryManagement.availableUoms
                }
                changePeriod={setPeriod}
                changeUom={setUom}
              />

              <Charts data={data} />

              <div className="dashboardBottom">
                <section className="box storeTable">
                  <h2>Store Overview</h2>

                  <GridTable
                    headers={[
                      "Store Name",
                      "Stock Qty",
                      "Purchase count",
                      "Sale count",
                      "Stock In",
                      "Stock Out",
                      "Action",
                    ]}
                    rows={data.storeOverview.map((s) => [
                      s.storeName,
                      s.stockQty,
                      s.purchase,
                      s.sale,
                      s.stockIn,
                      s.stockOut,

                      <button
                        key={s.branchId}
                        className="link"
                        onClick={() =>
                          move(
                            companyId +
                              "/store/" +
                              s.branchId +
                              "/overview",
                          )
                        }
                      >
                        View
                      </button>,
                    ])}
                  />
                </section>

                <section className="box activity">
                  <h2>Recent Activities</h2>

                  {data.recentActivities.length ? (
                    data.recentActivities.map((a, i) => (
                      <div key={i}>
                        <strong>{a.title}</strong>

                        <small>
                          {display(a.description)}
                          {" · "}
                          {dateLabel(a.createdAt)}
                        </small>
                      </div>
                    ))
                  ) : (
                    <p>No recent activities</p>
                  )}
                </section>
              </div>
            </>
          )
        }
      </Data>
    </>
  );
}

// =====================================================
// COMPANY STORE OVERVIEW
// =====================================================

export function LiveStores({
  companyId,
  query,
  move,
}: {
  companyId: number;
  query: string;
  move: Move;
}) {
  const [basic, setBasic] = useState(false);

  const [local, setLocal] = useState({
    query,
    page: 1,
  });

  const page =
    local.query === query ? local.page : 1;

  const view = (branchId: number) => (
    <button
      className="link"
      key={branchId}
      onClick={() =>
        move(
          companyId +
            "/store/" +
            branchId +
            "/overview",
        )
      }
    >
      View
    </button>
  );

  return (
    <>
      <div className="between">
        <h1>Store Overview</h1>

        <div className="row">
          <button
            className="btn2"
            onClick={() => setBasic(!basic)}
          >
            {basic
              ? "Show metrics"
              : "Basic store list"}
          </button>

          <button
            className="primary"
            onClick={() =>
              move(companyId + "/add-store")
            }
          >
            Add Store
          </button>
        </div>
      </div>

      {basic ? (
        <Data
          path={storePath(companyId)}
          schema={storeListSchema}
        >
          {({ stores }) => {
            const list = stores.filter(
              (s) => s.company_id === companyId,
            );

            return (
              <>
                <Cards
                  data={[
                    ["Total Stores", list.length],

                    [
                      "Active Stores",
                      list.filter(
                        (s) => s.status === "ACTIVE",
                      ).length,
                    ],

                    ["Total Employees", "—"],
                  ]}
                />

                <p>
                  Store-level metrics are unavailable
                  in the basic list.
                </p>

                <GridTable
                  headers={[
                    "Store Name",
                    "Store Code",
                    "Location",
                    "Status",
                    "Action",
                  ]}
                  rows={list
                    .filter((s) =>
                      (s.name + " " + s.code)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((s) => [
                      s.name,
                      s.code,
                      display(s.location),
                      s.status,
                      view(s.id),
                    ])}
                />
              </>
            );
          }}
        </Data>
      ) : (
        <Data
          path={storeOverviewPath(
            companyId,
            page,
            query,
          )}
          schema={storeOverviewSchema}
        >
          {({ data }) =>
            data.companyId !== companyId ? (
              wrongScope
            ) : (
              <>
                <Cards
                  data={[
                    [
                      "Total Stores",
                      data.summary.totalStores,
                    ],

                    [
                      "Active Stores",
                      data.summary.activeStores,
                    ],

                    [
                      "Total Employees",
                      data.summary.totalEmployees,
                    ],
                  ]}
                />

                <small>
                  Quantity unit: {display(data.uom)}
                </small>

                <GridTable
                  headers={[
                    "Store Name",
                    "Stock Items",
                    "Purchase",
                    "Sales",
                    "Stock IN",
                    "Stock OUT",
                    "Action",
                  ]}
                  rows={data.stores.map((s) => [
                    s.storeName,
                    s.stockItems,
                    rupees(s.purchase),
                    rupees(s.sales),
                    s.stockIn,
                    s.stockOut,
                    view(s.branchId),
                  ])}
                />

                <Pages
                  page={page}
                  totalPages={
                    data.pagination.totalPages
                  }
                  change={(page) =>
                    setLocal({
                      query,
                      page,
                    })
                  }
                />
              </>
            )
          }
        </Data>
      )}
    </>
  );
}

// =====================================================
// PARTICULAR STORE OVERVIEW — UPDATED
// =====================================================

function Overview({
  companyId,
  branchId,
}: {
  companyId: number;
  branchId: number;
}) {
  const [period, setPeriod] = useState("weekly");
  const [uom, setUom] = useState("");

  return (
    <Data
      path={tabPath(
        companyId,
        branchId,
        "overview",
        {
          period,
          uom,
        },
      )}
      schema={overviewSchema}
      refreshMs={30000}
    >
      {({ data }) =>
        !matches(data, companyId, branchId) ? (
          wrongScope
        ) : (
          <>
            {/* PARTICULAR STORE SUMMARY CARDS */}

            <Cards
              data={[
                [
                  "Inventory Value",
                  rupees(data.summary.inventoryValue),
                ],

                [
                  "Total No. of Items (Realtime)",
                  data.summary.totalItems ?? "—",
                ],

                [
                  "Total Quantity (Realtime)",
                  data.summary.totalQuantity ?? "—",
                ],
              ]}
            />

            {/* PURCHASE AND SALES OVERVIEW */}

            <div className="charts">
              <section className="box storeTable">
                <h2>Purchase Overview</h2>

                <Cards
                  data={[
                    [
                      "Pending RFQs",
                      data.purchaseOverview.pendingRFQs,
                    ],

                    [
                      "Received Orders",
                      data.purchaseOverview.receivedOrders,
                    ],

                    [
                      "Purchase Returns",
                      data.purchaseOverview.purchaseReturns ??
                        "—",
                    ],
                  ]}
                />
              </section>

              <section className="box storeTable">
                <h2>Sales Overview</h2>

                <Cards
                  data={[
                    [
                      "Pending SOs",
                      data.salesOverview.pendingSOs ??
                        "—",
                    ],

                    [
                      "Completed Orders",
                      data.salesOverview.completedOrders,
                    ],

                    [
                      "Sales Returns",
                      data.salesOverview.salesReturns ??
                        "—",
                    ],
                  ]}
                />
              </section>
            </div>

            <ChartTools
              period={period}
              uom={uom}
              units={
                data.inventoryManagement.availableUoms
              }
              changePeriod={setPeriod}
              changeUom={setUom}
            />

            <Charts data={data} />
          </>
        )
      }
    </Data>
  );
}

// =====================================================
// APPROVAL AND PURCHASE CONVERSION
// =====================================================

type Decision = {
  kind: "rfq" | "grn";
  id: string;
  action: "approve" | "reject" | "convert";
};

export function DecisionModal({
  decision,
  close,
  done,
}: {
  decision: Decision;
  close: () => void;
  done: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const lock = useRef(false);

  return (
    <Modal
      title={
        decision.action === "convert"
          ? "Convert to Purchase"
          : decision.action.toUpperCase() +
            " " +
            decision.kind.toUpperCase()
      }
      close={() => {
        if (!lock.current) close();
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();

          if (lock.current) return;

          const f = new FormData(e.currentTarget);

          lock.current = true;

          setBusy(true);
          setError("");

          try {
            const result =
              decision.action === "convert"
                ? await convertPurchase(
                    decision.id,
                    String(f.get("invoiceDate") || ""),
                    String(f.get("supplierCode") || ""),
                  )
                : await review(
                    decision.kind,
                    decision.id,
                    decision.action,
                    String(f.get("reason") || "").trim(),
                  );

            if (
              !result ||
              typeof result !== "object" ||
              !("success" in result) ||
              result.success !== true
            ) {
              throw new Error(
                "Unexpected response. Refresh before retrying.",
              );
            }

            done();
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Operation failed.",
            );
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        {decision.action === "reject" ? (
          <label>
            Rejection Reason

            <input
              name="reason"
              required
              maxLength={1000}
            />
          </label>
        ) : decision.action === "convert" ? (
          <>
            <label>
              Invoice Date

              <input
                type="date"
                name="invoiceDate"
                required
                max={new Date().toLocaleDateString(
                  "sv-SE",
                  {
                    timeZone: "Asia/Kolkata",
                  },
                )}
              />
            </label>

            <label>
              Supplier Code (required if no GSTIN)

              <input
                name="supplierCode"
                placeholder="VND-001"
              />
            </label>
          </>
        ) : (
          <p>
            Confirm approval of this{" "}
            {decision.kind.toUpperCase()}?
          </p>
        )}

        {error && <p role="alert">{error}</p>}

        <footer>
          <button
            type="button"
            className="btn2"
            disabled={busy}
            onClick={close}
          >
            Cancel
          </button>

          <button
            className="primary"
            disabled={busy}
          >
            {busy ? "Saving…" : "Confirm"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}

// =====================================================
// RFQ / GRN DETAILS MODAL
// =====================================================

export function RecordModal({
  kind,
  recordId,
  close,
}: {
  kind: "rfq" | "grn";
  recordId: string;
  close: () => void;
}) {
  return (
    <Modal
      title={kind.toUpperCase() + " Details"}
      close={close}
    >
      <Data
        path={recordPath(kind, recordId)}
        schema={recordSchema}
      >
        {({ data }) => {
          const info =
            data.rfqDetails &&
            typeof data.rfqDetails === "object"
              ? (data.rfqDetails as Record<
                  string,
                  unknown
                >)
              : data;

          const items = Array.isArray(data.items)
            ? data.items.filter(
                (x): x is Record<string, unknown> =>
                  !!x &&
                  typeof x === "object" &&
                  !Array.isArray(x),
              )
            : [];

          return (
            <>
              <GridTable
                headers={["Field", "Value"]}
                rows={[
                  [
                    "Number",
                    <span
                      key="document-number" title={display(data.grnNumber ?? data.rfqNumber)}
                    >
                      {shortGRN(
                        data.grnNumber ?? data.rfqNumber,
                      )}
                    </span>,
                  ],

                  [
                    "RFQ Number",
                    display(data.rfqNumber),
                  ],

                  [
                    "Supplier",
                    display(info.supplierName),
                  ],

                  [
                    "Company",
                    display(info.companyName),
                  ],

                  [
                    "Invoice Number",
                    display(data.invoiceNumber),
                  ],

                  [
                    "Approval",
                    display(data.approvalStatus),
                  ],

                  [
                    "Remarks",
                    display(info.remarks),
                  ],
                ]}
              />

              <GridTable
                headers={[
                  "Item",
                  "Code",
                  "Quantity",
                  "UOM",
                  "Unit Price",
                  "Value",
                ]}
                rows={items.map((i) => [
                  display(
                    i.productName ??
                      i.materialDescription,
                  ),

                  display(i.itemCode),

                  display(i.quantity),

                  display(i.uom),

                  display(i.unitPrice),

                  display(i.totalAmount),
                ])}
              />
            </>
          );
        }}
      </Data>
    </Modal>
  );
}

// =====================================================
// STORE TAB MANAGEMENT
// =====================================================

type Tab =
  | "inventory"
  | "rfq"
  | "grn"
  | "purchase";

export function LiveStoreTab({
  companyId,
  branchId,
  tab,
}: {
  companyId: number;
  branchId: number;
  tab: string;
}) {
  if (tab === "overview") {
    return (
      <Overview
        companyId={companyId}
        branchId={branchId}
      />
    );
  }

  if (
    [
      "inventory",
      "rfq",
      "grn",
      "purchase",
    ].includes(tab)
  ) {
    return (
      <Records
        key={
          companyId +
          "/" +
          branchId +
          "/" +
          tab
        }
        companyId={companyId}
        branchId={branchId}
        tab={tab as Tab}
      />
    );
  }

  return (
    <section className="box storeTable">
      <p>Live {tab} API is not available yet.</p>
    </section>
  );
}

// =====================================================
// INVENTORY / RFQ / GRN / PURCHASE RECORDS
// =====================================================

function Records({
  companyId,
  branchId,
  tab,
}: {
  companyId: number;
  branchId: number;
  tab: Tab;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [fromDate, setFrom] = useState("");
  const [toDate, setTo] = useState("");

  const [approvalStatus, setApproval] =
    useState("");

  const [view, setView] = useState("receipts");
  const [stockStatus, setStockStatus] = useState("");

  const [category, setCategory] = useState("");
  const [uom, setUom] = useState("");

  const [supplierCode, setSupplier] =
    useState("");

  const [invoicePage, setInvoicePage] =
    useState(1);

  const [record, setRecord] = useState<{
    kind: "rfq" | "grn";
    id: string;
  } | null>(null);

  const [decision, setDecision] =
    useState<Decision | null>(null);

  const [purchaseInvoice, setPurchaseInvoice] =
    useState<string | null>(null);

  const [expanded, setExpanded] = useState("");

  const [chosenInvoice, setChosenInvoice] =
    useState("");

  const [version, setVersion] = useState(0);
  const [notice, setNotice] = useState("");

  const filters = {
    search,
    fromDate,
    toDate,
  };

  const change =
    (fn: (v: string) => void) =>
    (v: string) => {
      fn(v);
      setPage(1);
      setInvoicePage(1);
    };

  const done = () => {
    setDecision(null);

    setNotice(
      "Operation completed successfully.",
    );

    setVersion((v) => v + 1);
  };

  const pages = (n: number) => (
    <Pages
      page={page}
      totalPages={n}
      change={setPage}
    />
  );

  // COMMON FILTERS

  const controls = (
    <div className="row">
      <SearchBox
        value={search}
        set={change(setSearch)}
        placeholder="Search records"
      />

      <label>
        From

        <input
          type="date"
          value={fromDate}
          max={toDate || undefined}
          onChange={(e) =>
            change(setFrom)(e.target.value)
          }
        />
      </label>

      <label>
        To

        <input
          type="date"
          value={toDate}
          min={fromDate || undefined}
          onChange={(e) =>
            change(setTo)(e.target.value)
          }
        />
      </label>

      {(tab === "rfq" || tab === "grn") && (
        <Select
          label="Approval"
          value={approvalStatus}
          values={[
            ["", "All"],
            ["pending", "Pending"],
            ["approved", "Approved"],
            ["rejected", "Rejected"],
          ]}
          change={change(setApproval)}
        />
      )}
    </div>
  );

  let content: ReactNode;

  // ===================================================
  // INVENTORY TAB WITH BATCH ID
  // ===================================================

  if (tab === "inventory") {
    content = (
      <Data
        path={tabPath(
          companyId,
          branchId,
          "inventory",
          {
            ...filters,
            page,
            limit: 10,
            view,
            stockStatus,
            category,
            uom,
          },
        )}
        schema={inventorySchema}
      >
        {({ data }) =>
          !matches(data, companyId, branchId) ? (
            wrongScope
          ) : (
            <>
              <Cards
                data={[
                  [
                    "Total SKUs (Categories)",
                    data.summary.totalSkus,
                  ],

                  [
                    "Total Stocks",
                    rupees(data.summary.totalStocks),
                  ],

                  [
                    "Low Stock",
                    data.summary.lowStock,
                  ],

                  [
                    "Out of Stock",
                    data.summary.outOfStock,
                  ],
                ]}
              />

              <div className="row">
                <Select
                  label="Category"
                  value={category}
                  values={[
                    ["", "All"],
                    ...data.filters.availableCategories.map(
                      (c) =>
                        [c, c] as [string, string],
                    ),
                  ]}
                  change={change(setCategory)}
                />

                <Select
                  label="UOM"
                  value={uom}
                  values={[
                    ["", "All"],
                    ...data.filters.availableUoms.map(
                      (u) =>
                        [u, u] as [string, string],
                    ),
                  ]}
                  change={change(setUom)}
                />
              </div>

              <GridTable
                headers={[
                  "Item Name",
                  "Batch ID",
                  "Category",
                  "Quantity",
                  "HSN",
                  "Price / Unit",
                  "Costing",
                  "Aging",
                ]}
                rows={data.items.map((i) => [
                  display(i.itemName),

                  display(i.batchId),

                  display(i.category),

                  i.quantity + " " + (i.uom || ""),

                  display(i.hsnCode),

                  rupees(i.pricePerPiece),

                  rupees(i.costing),

                  display(i.aging),
                ])}
              />

              {pages(data.pagination.totalPages)}
            </>
          )
        }
      </Data>
    );
  }

  // ===================================================
  // RFQ TAB
  // ===================================================

  else if (tab === "rfq") {
    content = (
      <Data
        key={version}
        path={tabPath(
          companyId,
          branchId,
          "rfqs",
          {
            ...filters,
            page,
            limit: 10,
            approvalStatus,
          },
        )}
        schema={rfqSchema}
      >
        {({ data }) =>
          !matches(data, companyId, branchId) ? (
            wrongScope
          ) : (
            <>
              <Cards
                data={[
                  [
                    "Total RFQs",
                    data.summary.totalRFQs,
                  ],

                  [
                    "Approved",
                    data.summary.approvedRFQs,
                  ],

                  [
                    "Pending",
                    data.summary.pendingRFQs,
                  ],
                ]}
              />

              <GridTable
                headers={[
                  "RFQ Number",
                  "Created on",
                  "Items",
                  "Total Quantity",
                  "Supplier",
                  "Status",
                  "Action",
                ]}
                rows={data.rfqs.map((r) => [
                  <span
                    key={r.id}
                    title={r.rfqNumber}
                  >
                    {r.rfqNumber
                      .split("-")
                      .slice(0, 3)
                      .join("-")}
                  </span>,

                  dateLabel(r.createdOn),

                  r.items,

                  r.totalQuantityDisplay,

                  display(r.supplierName),

                  <Tag key="status" label={r.status} />,

                  <div
                    className="row"
                    key={r.id}
                    style={{
                      display: "flex",
                      flexDirection: "row",
                      flexWrap: "nowrap",
                      alignItems: "center",
                      width: "max-content",
                      gap: "8px",
                    }}
                  >
                    <button
                      className="btn2"
                      onClick={() =>
                        setRecord({
                          kind: "rfq",
                          id: r.id,
                        })
                      }
                    >
                      Open
                    </button>

                    <Action
                      label="Download RFQ"

                      run={() =>
                        downloadRFQ(
                          companyId,
                          branchId,
                          r.id,
                          r.rfqNumber,
                        )
                      }
                    />

                    {r.actions.canApprove && (
                      <button
                        className="primary"
                        onClick={() =>
                          setDecision({
                            kind: "rfq",
                            id: r.id,
                            action: "approve",
                          })
                        }
                      >
                        Approve
                      </button>
                    )}

                    {r.actions.canReject && (
                      <button
                        className="btn2"
                        onClick={() =>
                          setDecision({
                            kind: "rfq",
                            id: r.id,
                            action: "reject",
                          })
                        }
                      >
                        Reject
                      </button>
                    )}
                  </div>,
                ])}
              />

              {pages(data.pagination.totalPages)}
            </>
          )
        }
      </Data>
    );
  }

  // ===================================================
  // GRN TAB
  // ===================================================

  else if (tab === "grn") {
    content = (
      <Data
        key={version}
        path={tabPath(
          companyId,
          branchId,
          "grns",
          {
            ...filters,
            page,
            limit: 10,
            approvalStatus,
          },
        )}
        schema={grnSchema}
      >
        {({ data }) =>
          !matches(data, companyId, branchId) ? (
            wrongScope
          ) : (
            <>
              <Cards
                data={[
                  [
                    "Total GRNs",
                    data.summary.totalGRNs,
                  ],

                  [
                    "Approved",
                    data.summary.approvedGRNs,
                  ],

                  [
                    "Pending",
                    data.summary.pendingGRNs,
                  ],
                ]}
              />

              <GridTable
                headers={[
                  "GRN Number",
                  "Created on",
                  "Items",
                  "Total Quantity",
                  "Supplier",
                  "Status",
                  "Action",
                ]}
                rows={data.grns.map((g) => [
                  <span key="grn-number" title={g.grnNumber}>
                    {shortGRN(g.grnNumber)}
                  </span>,

                  dateLabel(g.createdOn),

                  g.items,

                  g.totalQuantityDisplay,

                  display(g.supplierName),

                  <Tag key="status" label={g.status} />,

                  <div
                    className="row"
                    key={g.id}

                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "nowrap",
                      width: "max-content",
                      gap: 8,
                    }}
                  >
                    <button
                      className="btn2"
                      onClick={() =>
                        setRecord({
                          kind: "grn",
                          id: g.id,
                        })
                      }
                    >
                      View
                    </button>

                    {g.actions.canApprove && (
                      <button
                        className="primary"
                        onClick={() =>
                          setDecision({
                            kind: "grn",
                            id: g.id,
                            action: "approve",
                          })
                        }
                      >
                        Approve
                      </button>
                    )}

                    {g.actions.canReject && (
                      <button
                        className="btn2"
                        onClick={() =>
                          setDecision({
                            kind: "grn",
                            id: g.id,
                            action: "reject",
                          })
                        }
                      >
                        Reject
                      </button>
                    )}

                    {g.actions.canConvertToPurchase && (
                      <button
                        className="primary"
                        onClick={() =>
                          setDecision({
                            kind: "grn",
                            id: g.id,
                            action: "convert",
                          })
                        }
                      >
                        Convert Purchase
                      </button>
                    )}

                    <GrnDownloadMenu
                      key={g.id}

                      companyId={companyId}

                      branchId={branchId}

                      grnId={g.id}

                      grnNumber={g.grnNumber}

                      canDownloadInvoice={
                        g.actions.canDownload === true
                      }

                      invoiceFileName={
                        g.invoiceFile?.fileName
                      }
                    />
                  </div>,
                ])}
              />

              {pages(data.pagination.totalPages)}
            </>
          )
        }
      </Data>
    );
  }

  // ===================================================
  // PURCHASE TAB
  // ===================================================

  else {
    const purchaseFilters = {
      ...filters,
      supplierCode,
    };

    content = (
      <Data
        path={tabPath(
          companyId,
          branchId,
          "purchases",
          {
            ...purchaseFilters,
            page,
            limit: 10,
            invoicePage,
            invoiceLimit: 5,
          },
        )}
        schema={purchaseSchema}
      >
        {({ data }) =>
          !matches(data, companyId, branchId) ? (
            wrongScope
          ) : (
            <>
              <Cards
                data={[
                  [
                    "Total Suppliers",
                    data.summary.totalSuppliers,
                  ],

                  [
                    "Total Invoices",
                    data.summary.totalInvoices,
                  ],

                  [
                    "Purchase Returns",
                    data.summary.purchaseReturns ?? "—",
                  ],
                ]}
              />

              <div className="between">
                <h2>Vendor-wise Purchase History</h2>

                <Action
                  label="Export"
                  run={() =>
                    purchaseExport(
                      companyId,
                      branchId,
                      purchaseFilters,
                    )
                  }
                />
              </div>

              {supplierCode && (
                <button
                  className="btn2"
                  onClick={() =>
                    change(setSupplier)("")
                  }
                >
                  All suppliers
                </button>
              )}

              <div className="box tablewrap history">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Supplier",
                        "Total Invoices",
                        "Total Purchase Value",
                        "Recent Invoice Date",
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {data.suppliers.map((s) => {
                      const opened =
                        expanded === s.supplierCode ||
                        supplierCode === s.supplierCode;

                      const current =
                        s.invoices.find(
                          (i) =>
                            i.invoiceId === chosenInvoice,
                        ) ||
                        s.invoices.find(
                          (i) => i.isLatest,
                        ) ||
                        s.invoices[0];

                      return (
                        <Fragment key={s.supplierCode}>
                          <tr>
                            <td>
                              <button
                                className="row"
                                aria-expanded={opened}
                                onClick={() => {
                                  setExpanded(
                                    opened
                                      ? ""
                                      : s.supplierCode,
                                  );

                                  setChosenInvoice("");

                                  if (
                                    opened &&
                                    supplierCode
                                  ) {
                                    change(setSupplier)("");
                                  }
                                }}
                              >
                                {opened ? "⌄" : "›"}{" "}

                                <span>
                                  {s.supplierName}

                                  <small>
                                    {s.supplierCode}
                                  </small>
                                </span>
                              </button>
                            </td>

                            <td>{s.totalInvoices}</td>

                            <td>
                              {rupees(s.totalPurchaseValue)}
                            </td>

                            <td>
                              {dateLabel(s.recentInvoiceDate)}
                            </td>
                          </tr>

                          {opened && (
                            <tr className="expanded">
                              <td colSpan={4}>
                                <div className="invoiceGrid">
                                  <div>
                                    Invoices

                                    {s.invoices.map((i) => (
                                      <button
                                        className={
                                          "btn2 between " +
                                          (current?.invoiceId ===
                                          i.invoiceId
                                            ? "selected"
                                            : "")
                                        }
                                        key={i.invoiceId}
                                        onClick={() =>
                                          setChosenInvoice(
                                            i.invoiceId,
                                          )
                                        }
                                      >
                                        {i.invoiceNumber}

                                        {i.isLatest && (
                                          <small>Latest</small>
                                        )}
                                      </button>
                                    ))}

                                    {supplierCode ===
                                    s.supplierCode ? (
                                      <Pages
                                        page={invoicePage}
                                        totalPages={
                                          s.invoicePagination.totalPages
                                        }
                                        change={setInvoicePage}
                                      />
                                    ) : (
                                      <button
                                        className="link"
                                        onClick={() => {
                                          setExpanded(
                                            s.supplierCode,
                                          );

                                          change(setSupplier)(
                                            s.supplierCode,
                                          );
                                        }}
                                      >
                                        View All Invoices
                                      </button>
                                    )}
                                  </div>

                                  <div>
                                    {current ? (
                                      <Data
                                        path={invoicePath(
                                          companyId,
                                          branchId,
                                          current.invoiceId,
                                        )}
                                        schema={invoiceSchema}
                                      >
                                        {({ data: invoice }) => (
                                          <>
                                            <b>
                                              Invoice:{" "}
                                              {invoice.invoiceNumber}
                                            </b>

                                            <small>
                                              Invoice Date:{" "}
                                              {dateLabel(
                                                invoice.invoiceDate,
                                              )}

                                              {" · "}

                                              RFQ Number:{" "}
                                              {invoice.rfqNumbers.join(", ")}
                                            </small>

                                            <GridTable
                                              headers={[
                                                "Category",
                                                "Item",
                                                "Product Code",
                                                "HSN Code",
                                                "Qty",
                                                "Value",
                                              ]}
                                              rows={invoice.items.map(
                                                (i) => [
                                                  display(i.category),

                                                  display(i.itemName),

                                                  display(i.productCode),

                                                  display(i.hsnCode),

                                                  display(i.quantity) +
                                                    " " +
                                                    (i.uom || ""),

                                                  rupees(i.value),
                                                ],
                                              )}
                                            />

                                            <button
                                              className="primary"
                                              onClick={() =>
                                                setPurchaseInvoice(
                                                  current.invoiceId,
                                                )
                                              }
                                            >
                                              View Full Purchase Details
                                            </button>
                                          </>
                                        )}
                                      </Data>
                                    ) : (
                                      <p>
                                        No invoices on this page.
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}

                    {!data.suppliers.length && (
                      <tr>
                        <td
                          colSpan={4}
                          className="empty"
                        >
                          No purchase records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {pages(data.pagination.totalPages)}
            </>
          )
        }
      </Data>
    );
  }

  // ===================================================
  // MAIN RECORDS RENDER
  // ===================================================

  return (
    <>
      {notice && (
        <p role="status">{notice}</p>
      )}

      {controls}

      {tab === "inventory" && (
        <div className="row">
          <Select
            label="Inventory View"
            value={view}
            values={[
              [
                "receipts",
                "Inventory IN / Receipts",
              ],
              [
                "stocks",
                "Current Stock",
              ],
            ]}
            change={(v) => {
              change(setView)(v);
              setStockStatus("");
            }}
          />

          {view === "stocks" && (
            <Select
              label="Stock Status"
              value={stockStatus}
              values={[
                ["", "All"],
                ["in_stock", "In Stock"],
                ["low_stock", "Low Stock"],
                ["out_of_stock", "Out of Stock"],
              ]}
              change={change(setStockStatus)}
            />
          )}
        </div>
      )}

      {fromDate &&
      toDate &&
      fromDate > toDate ? (
        <p role="alert">
          From date must be before To date.
        </p>
      ) : (
        content
      )}

      {record && (
        <RecordModal
          kind={record.kind}
          recordId={record.id}
          close={() => setRecord(null)}
        />
      )}

      {decision && (
        <DecisionModal
          decision={decision}
          close={() => setDecision(null)}
          done={done}
        />
      )}

      {/* FULL PURCHASE DETAILS */}

      {purchaseInvoice && (
        <Modal
          title="Purchase Details"
          close={() => setPurchaseInvoice(null)}
        >
          <Data
            path={invoicePath(
              companyId,
              branchId,
              purchaseInvoice,
            )}
            schema={invoiceSchema}
          >
            {({ data }) => (
              <>
                <h2>
                  Invoice: {data.invoiceNumber}
                </h2>

                <small>
                  {dateLabel(data.invoiceDate)}
                  {" · "}
                  {display(data.supplierName)}
                  {" · RFQ: "}
                  {data.rfqNumbers.join(", ")}
                </small>

                <GridTable
                  headers={[
                    "Category",
                    "Item",
                    "Product Code",
                    "HSN",
                    "Qty",
                    "Value",
                  ]}
                  rows={data.items.map((i) => [
                    display(i.category),

                    display(i.itemName),

                    display(i.productCode),

                    display(i.hsnCode),

                    display(i.quantity) +
                      " " +
                      (i.uom || ""),

                    rupees(i.value),
                  ])}
                />

                <Cards
                  data={[
                    [
                      "Taxable Amount",
                      rupees(data.totalTaxableAmount),
                    ],

                    [
                      "GST",
                      rupees(data.totalGstAmount),
                    ],

                    [
                      "Total Purchase Value",
                      rupees(data.totalPurchaseValue),
                    ],
                  ]}
                />

                {data.grns
                  .filter((g) => g.invoiceFile)
                  .map((g) => (
                    <Action
                      key={g.id}
                      label={
                        "Download " +
                        shortGRN(g.grnNumber)
                      }
                      run={() =>
                        invoiceDownload(
                          g.id,
                          g.invoiceFile?.fileName ||
                            "invoice.pdf",
                        )
                      }
                    />
                  ))}
              </>
            )}
          </Data>
        </Modal>
      )}
    </>
  );
}

// =====================================================
// EMPLOYEE MANAGEMENT / SUPPLIERS
// =====================================================

export function LivePeople({
  companyId,
  active,
  query,
  suppliers = false,
}: {
  companyId: number;
  active: boolean;
  query: string;
  suppliers?: boolean;
}) {
  const [chosen, setChosen] = useState("");

  return (
    <Data
      path={storePath(companyId)}
      schema={storeListSchema}
    >
      {({ stores }) => {
        const list = stores.filter(
          (s) => s.company_id === companyId,
        );

        const store: Store | undefined =
          list.find(
            (s) => String(s.id) === chosen,
          ) || list[0];

        if (!store) {
          return (
            <p>
              No stores in this company.
              Create a store first.
            </p>
          );
        }

        return (
          <>
            <h1>
              {suppliers
                ? "Purchase Suppliers"
                : "Employee Management"}
            </h1>

            <Select
              label="Store"
              value={String(store.id)}
              values={list.map((s) => [
                String(s.id),
                s.name,
              ])}
              change={setChosen}
            />

            {suppliers ? (
              <LiveStoreTab
                companyId={companyId}
                branchId={store.id}
                tab="purchase"
              />
            ) : (
              <Employees
                key={store.id}
                store={store}
                active={
                  active &&
                  store.status === "ACTIVE"
                }
                query={query}
              />
            )}
          </>
        );
      }}
    </Data>
  );
}