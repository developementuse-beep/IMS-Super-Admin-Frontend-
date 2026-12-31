"use client";

import {
  useEffect,
  useState,
  type CSSProperties,
} from "react";
import CardIcon from "@/components/workspace/CardIcon";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ListFilter,
  Users,
} from "lucide-react";

import {
  GridTable,
  Modal,
  SearchBox,
} from "@/components/workspace/AdminKit";

import { Data } from "./Data";

import {
  salesTabs,
  salesDashboardPath,
  salesOrderPath,
  salesOrderSchema,
  salesDocumentSchema,
  getStoreSales,
  documentPath,
  downloadSalesDocument,
  inStore,
  type SalesDashboard,
  type SalesRow,
  type SalesTab,
} from "@/services/sales.service";

// =====================================================
// DEFAULT FILTERS
// =====================================================

const emptyFilters = {
  search: "",
  status: "",
  from_date: "",
  to_date: "",
};

// =====================================================
// STATUS OPTIONS
// =====================================================

const statusOptions: Record<SalesTab, string[]> = {
  so: [
    "pending",
    "confirmed",
    "on_hold",
    "partially_packed",
    "packed",
    "partially_dispatched",
    "dispatched",
    "completed",
    "invoiced",
    "cancelled",
  ],

  pl: [
    "pending_approval",
    "approved",
    "rejected",
    "packed",
    "cancelled",
  ],

  dc: [
    "ready_to_dispatch",
    "dispatched",
    "delivered",
    "cancelled",
  ],

  invoice: [
    "draft",
    "pending_approval",
    "eway_pending",
    "completed",
    "final",
    "paid",
    "rejected",
  ],

  returns: [
    "pending",
    "approved",
    "completed",
    "rejected",
    "cancelled",
  ],
};

// =====================================================
// COMMON FORMATTERS
// =====================================================

const display = (value: unknown) =>
  value == null ||
  value === "" ||
  typeof value === "object"
    ? "—"
    : String(value);

const title = (value: string) =>
  value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase()
    );

const money = (value: unknown) =>
  value == null ||
  value === "" ||
  !Number.isFinite(Number(value))
    ? "—"
    : Number(value).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      });

const date = (value?: string | null) => {
  if (!value) return "—";

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      });
};

const tabName = (tab: SalesTab) =>
  salesTabs.find(([key]) => key === tab)![1];

// =====================================================
// TYPES
// =====================================================

type Selection = {
  tab: SalesTab;
  row: SalesRow;
};

type Result = {
  path: string;
  version: number;
  data?: SalesDashboard;
  error?: string;
};

// =====================================================
// INLINE STYLES
// =====================================================

const noWrap: CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  flexWrap: "nowrap",
};

// =====================================================
// STATUS BADGE
// =====================================================

function Status({ row }: { row: SalesRow }) {
  const status =
    row.display_status || row.status;

  const color =
    /reject|cancel/i.test(status)
      ? "#af2929"
      : /partial|pending|hold|draft/i.test(status)
        ? "#a65b06"
        : /completed|invoiced|paid/i.test(status)
          ? "#9420a0"
          : "#178447";

  const background =
    color === "#af2929"
      ? "#ffeaea"
      : color === "#a65b06"
        ? "#fff4df"
        : color === "#9420a0"
          ? "#f8eefa"
          : "#e6f8ec";

  return (
    <span
      className="state"
      style={{
        color,
        background,
      }}
    >
      {row.status_label || title(status)}
    </span>
  );
}

// =====================================================
// PDF DOWNLOAD BUTTON
// =====================================================

function DownloadButton({
  tab,
  row,
}: Selection) {
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const available = Boolean(
    documentPath(tab, row, "pdf")
  );

  return (
    <div>
      <button
        type="button"
        className="btn2 sm"
        aria-label={
          "Download " + display(row.number)
        }
        title={
          available
            ? "Download PDF"
            : "PDF not available"
        }
        disabled={!available || busy}
        onClick={async () => {
          setBusy(true);
          setError("");

          try {
            await downloadSalesDocument(
              tab,
              row
            );
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Download failed."
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download />
      </button>

      {error && (
        <small
          role="alert"
          style={{
            whiteSpace: "normal",
          }}
        >
          {error}
        </small>
      )}
    </div>
  );
}

// =====================================================
// DETAIL FIELDS
// =====================================================

function Fields({
  data,
}: {
  data: Record<string, unknown>;
}) {
  return (
    <div
      style={{
        display: "grid",

        gridTemplateColumns:
          "repeat(auto-fit,minmax(160px,1fr))",

        gap: 12,

        overflowWrap: "anywhere",
      }}
    >
      {Object.entries(data)
        .filter(
          ([, value]) =>
            value == null ||
            [
              "string",
              "number",
              "boolean",
            ].includes(typeof value)
        )
        .map(([key, value]) => (
          <div key={key}>
            <small>
              {title(key)}
            </small>

            <b>
              {display(value)}
            </b>
          </div>
        ))}
    </div>
  );
}

// =====================================================
// DOCUMENT DETAILS RENDERER
// =====================================================

function DocumentFields({
  value,
  depth = 0,
}: {
  value: unknown;
  depth?: number;
}) {
  if (
    value == null ||
    typeof value !== "object"
  ) {
    return <p>{display(value)}</p>;
  }

  if (depth > 6) {
    return (
      <small>
        Additional nested details omitted.
      </small>
    );
  }

  if (Array.isArray(value)) {
    return (
      <div
        style={{
          display: "grid",
          gap: 10,
        }}
      >
        {value.length ? (
          value.map((entry, index) => (
            <section
              className="box"
              key={index}
              style={{
                padding: 12,
              }}
            >
              <DocumentFields
                value={entry}
                depth={depth + 1}
              />
            </section>
          ))
        ) : (
          <small>No records</small>
        )}
      </div>
    );
  }

  const entries = Object.entries(
    value as Record<string, unknown>
  );

  const visible = Object.fromEntries(
    entries.filter(
      ([key]) =>
        !/^(success|message|actions|.*_url|.*token|password|.*hash)$/i.test(
          key
        )
    )
  );

  return (
    <div
      style={{
        display: "grid",
        gap: 14,
      }}
    >
      <Fields data={visible} />

      {Object.entries(visible)
        .filter(
          ([, entry]) =>
            entry !== null &&
            typeof entry === "object"
        )
        .map(([key, entry]) => (
          <section key={key}>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              {title(key)}
            </h2>

            <DocumentFields
              value={entry}
              depth={depth + 1}
            />
          </section>
        ))}
    </div>
  );
}

// =====================================================
// VIEW SALES DETAILS MODAL
// =====================================================

function SalesDetails({
  selected,
  companyId,
  branchId,
  close,
  open,
  back,
}: {
  selected: Selection;
  companyId: number;
  branchId: number;
  close: () => void;
  open: (selection: Selection) => void;
  back?: () => void;
}) {
  const { row, tab } = selected;

  if (
    !inStore(
      row,
      companyId,
      branchId
    )
  ) {
    return null;
  }

  const jsonPath = documentPath(
    tab,
    row,
    "json"
  );

  return (
    <Modal
      title={
        tabName(tab) +
        " · " +
        display(row.number)
      }
      close={close}
    >
      <div className="between">
        {back && (
          <button
            className="btn2"
            onClick={back}
          >
            <ChevronLeft />
            Back
          </button>
        )}

        <Status row={row} />

        <DownloadButton
          tab={tab}
          row={row}
        />
      </div>

      <Fields
        data={{
          customer: row.customer_name,

          created_on: date(row.created_at),

          sales_order: row.so_number,

          value: money(
            row.order_value ?? row.amount
          ),

          quantity: row.quantity,

          total_packages: row.total_packages,
        }}
      />

      {/* SALES ORDER COMPLETE DETAILS */}

      {tab === "so" ? (
        <Data
          path={salesOrderPath(
            companyId,
            branchId,
            row.id
          )}
          schema={salesOrderSchema}
        >
          {(data) => {
            const docs: Selection[] = [
              ...data.packing_lists.map((row) => ({
                row,
                tab: "pl" as const,
              })),

              ...data.delivery_challans.map((row) => ({
                row,
                tab: "dc" as const,
              })),

              ...data.invoices.map((row) => ({
                row,
                tab: "invoice" as const,
              })),
            ];

            if (
              data.company.id !== companyId ||
              data.store.branch_id !== branchId ||
              data.overview.sales_order_id !== row.id ||
              docs.some(
                ({ row }) =>
                  !inStore(
                    row,
                    companyId,
                    branchId
                  )
              )
            ) {
              return (
                <p role="alert">
                  Unexpected order or store response.
                </p>
              );
            }

            return (
              <>
                <h2>Customer Details</h2>

                <Fields
                  data={data.customer}
                />

                <h2>Order Details</h2>

                <Fields
                  data={data.order_details}
                />

                <h2>Quantity Summary</h2>

                <Fields
                  data={data.quantity_summary}
                />

                <h2>Products</h2>

                <GridTable
                  headers={[
                    "Item",
                    "Code",
                    "Ordered",
                    "Packed",
                    "Sent",
                    "UOM",
                    "Unit Price",
                    "Amount",
                  ]}
                  rows={data.items.map((item) => [
                    display(item.product_name),

                    display(item.item_code),

                    display(item.ordered_quantity),

                    display(item.packed_quantity),

                    display(item.dispatched_quantity),

                    display(item.unit),

                    money(item.unit_price),

                    money(item.total_amount),
                  ])}
                />

                <h2>Financial Summary</h2>

                <Fields
                  data={Object.fromEntries(
                    Object.entries(
                      data.financial_summary
                    ).map(([key, value]) => [
                      key,
                      money(value),
                    ])
                  )}
                />

                <h2>Related Documents</h2>

                <GridTable
                  headers={[
                    "Document",
                    "Number",
                    "Status",
                    "Action",
                  ]}
                  rows={docs.map((doc) => [
                    tabName(doc.tab),

                    display(doc.row.number),

                    <Status
                      key="status"
                      row={doc.row}
                    />,

                    <div
                      key="actions"
                      style={noWrap}
                    >
                      <button
                        type="button"
                        className="btn2 sm"
                        onClick={() =>
                          open(doc)
                        }
                      >
                        View Details
                      </button>

                      <DownloadButton
                        {...doc}
                      />
                    </div>,
                  ])}
                />
              </>
            );
          }}
        </Data>
      ) : jsonPath ? (
        /* PACKING LIST / DC / INVOICE */

        <Data
          path={jsonPath}
          schema={salesDocumentSchema}
        >
          {(data) => (
            <DocumentFields
              value={data.data ?? data}
            />
          )}
        </Data>
      ) : (
        <>
          <h2>Document Summary</h2>

          <DocumentFields value={row} />

          <small>
            Detailed document is not available
            through the current API.
          </small>
        </>
      )}
    </Modal>
  );
}

// =====================================================
// MAIN LIVE SALES COMPONENT
// =====================================================

export default function LiveSales({
  companyId,
  branchId,
}: {
  companyId: number;
  branchId: number;
}) {
  // ACTIVE TAB

  const [tab, setTab] =
    useState<SalesTab>("so");

  // FILTERS

  const [filters, setFilters] =
    useState(emptyFilters);

  const [draft, setDraft] =
    useState(emptyFilters);

  // PAGINATION

  const [page, setPage] = useState(1);

  // FILTER PANEL

  const [panel, setPanel] =
    useState<"status" | "date" | null>(null);

  // API RESPONSE

  const [result, setResult] =
    useState<Result>();

  const [version, setVersion] =
    useState(0);

  // DOCUMENT MODAL HISTORY

  const [history, setHistory] =
    useState<Selection[]>([]);

  // ===================================================
  // FETCH PARTICULAR STORE SALES
  // ===================================================

  const path = salesDashboardPath(
    companyId,
    branchId,
    tab,
    page,
    filters
  );

  useEffect(() => {
    const controller =
      new AbortController();

    getStoreSales(
      path,
      companyId,
      branchId,
      tab,
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({
            path,
            version,
            data,
          });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setResult({
            path,
            version,

            error:
              e instanceof Error
                ? e.message
                : "Could not load sales.",
          });
        }
      });

    return () => controller.abort();
  }, [
    path,
    companyId,
    branchId,
    tab,
    version,
  ]);

  const current =
    result?.path === path &&
    result.version === version
      ? result
      : undefined;

  const data = current?.data;

  const cards = data?.cards;

  const loading = !current;

  const invalidDate = Boolean(
    draft.from_date &&
      draft.to_date &&
      draft.from_date > draft.to_date
  );

  // ===================================================
  // CHANGE TAB
  // ===================================================

  function changeTab(next: SalesTab) {
    setTab(next);

    setPage(1);

    setFilters((old) => ({
      ...old,
      status: "",
    }));

    setDraft((old) => ({
      ...old,
      status: "",
    }));

    setPanel(null);

    setHistory([]);
  }

  // ===================================================
  // APPLY FILTERS
  // ===================================================

  function apply() {
    if (invalidDate) return;

    setFilters({
      ...draft,
      search: draft.search.trim(),
    });

    setPage(1);

    setPanel(null);
  }

  // ===================================================
  // DYNAMIC TABLE HEADERS
  // ===================================================

  const headers = [
    "S No",

    tab === "so"
      ? "S.O Number"
      : tab === "pl"
        ? "Packing List Number"
        : tab === "dc"
          ? "Challan Number"
          : tab === "invoice"
            ? "Invoice Number"
            : "Return Number",

    "Customer",

    "Created On",

    tab === "pl"
      ? "Quantity"
      : tab === "so"
        ? "Order Value"
        : "Value",

    "Status",

    "Action",
  ];

  // ===================================================
  // MAIN UI
  // ===================================================

  return (
    <section
      aria-label="Store sales"
      style={{
        display: "grid",
        gap: 24,
      }}
    >
      {/* ===============================================
          TOP FOUR SALES CARDS
      =============================================== */}

      <div className="stats">
        {(
          [
            [
              "Total Sales",
              money(cards?.total_sales),
            ],

            [
              "Total Sales Order",
              cards?.total_sales_orders ?? "—",
            ],

            [
              "Pending Approvals",
              cards?.pending_approvals ?? "—",
            ],

            [
              "Sales Return",
              cards?.sales_returns ?? "—",
            ],
          ] as const
        ).map(([label, value]) => (
          <section
            className="stat box"
            key={label}
          >
            <i>
  <CardIcon label={label} />
</i>

            <div>
              <small>
                {label}
              </small>

              <div
                className="between"
                style={{
                  gap: 8,
                }}
              >
                <strong>
                  {value.toLocaleString(
                    "en-IN"
                  )}
                </strong>

                {label === "Sales Return" && (
                  <button
                    className="btn2 sm"
                    disabled={
                      !cards?.returns_available
                    }
                    onClick={() =>
                      changeTab("returns")
                    }
                  >
                    View Returns
                  </button>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* ===============================================
          SEARCH AND FILTERS
      =============================================== */}

      <form
        onSubmit={(e) => {
          e.preventDefault();

          apply();
        }}
        style={{
          display: "grid",
          gap: 12,
        }}
      >
        <div className="between">
          <h2>
            {tab === "returns"
              ? "Sales Returns"
              : "All Sales order"}
          </h2>

          <div
            className="row"
            style={{
              gap: 10,
            }}
          >
            <SearchBox
              value={draft.search}
              set={(search) =>
                setDraft((old) => ({
                  ...old,

                  search: search.slice(0, 255),
                }))
              }
              placeholder="Search by sales order number or customer"
            />

            <button
              type="submit"
              className="btn2 sm"
              disabled={invalidDate}
            >
              Search
            </button>

            <button
              type="button"
              className="btn2"
              aria-expanded={panel === "status"}
              onClick={() =>
                setPanel(
                  panel === "status"
                    ? null
                    : "status"
                )
              }
            >
              <ListFilter />

              Filters
            </button>

            <button
              type="button"
              className="btn2"
              aria-expanded={panel === "date"}
              onClick={() =>
                setPanel(
                  panel === "date"
                    ? null
                    : "date"
                )
              }
            >
              <CalendarDays />

              Date
            </button>
          </div>
        </div>

        {/* FILTER PANEL */}

        {panel && (
          <div
            className="box row"
            style={{
              padding: 14,
              alignItems: "flex-end",
            }}
          >
            {panel === "status" ? (
              <label>
                Status

                <select
                  value={draft.status}
                  onChange={(e) =>
                    setDraft((old) => ({
                      ...old,

                      status: e.target.value,
                    }))
                  }
                >
                  <option value="">
                    All
                  </option>

                  {statusOptions[tab].map(
                    (status) => (
                      <option
                        value={status}
                        key={status}
                      >
                        {title(status)}
                      </option>
                    )
                  )}
                </select>
              </label>
            ) : (
              <>
                <label>
                  From

                  <input
                    type="date"
                    value={draft.from_date}
                    onChange={(e) =>
                      setDraft((old) => ({
                        ...old,

                        from_date: e.target.value,
                      }))
                    }
                  />
                </label>

                <label>
                  To

                  <input
                    type="date"
                    value={draft.to_date}
                    onChange={(e) =>
                      setDraft((old) => ({
                        ...old,

                        to_date: e.target.value,
                      }))
                    }
                  />
                </label>
              </>
            )}

            <button
              className="primary"
              type="submit"
              disabled={invalidDate}
            >
              Apply
            </button>

            <button
              type="button"
              className="btn2"
              onClick={() => {
                setDraft(emptyFilters);

                setFilters(emptyFilters);

                setPage(1);

                setPanel(null);
              }}
            >
              Clear All
            </button>
          </div>
        )}

        {invalidDate && (
          <p role="alert">
            From date must be before or equal to To date.
          </p>
        )}

        {Object.values(filters).some(Boolean) && (
          <div className="row">
            <small>
              Filters applied
            </small>

            <button
              type="button"
              className="link"
              onClick={() => {
                setDraft(emptyFilters);

                setFilters(emptyFilters);

                setPage(1);
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </form>

      {/* ===============================================
          SALES TABS
      =============================================== */}

      <nav
        aria-label="Sales documents"
        style={{
          display: "flex",

          gap: 18,

          overflowX: "auto",

          borderBottom:
            "1px solid var(--line)",
        }}
      >
        {salesTabs
          .filter(
            ([key]) =>
              key !== "returns" ||
              tab === "returns"
          )
          .map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-current={
                tab === key
                  ? "page"
                  : undefined
              }
              onClick={() =>
                changeTab(key)
              }
              style={{
                padding: "12px 20px",

                whiteSpace: "nowrap",

                color:
                  tab === key
                    ? "var(--ink)"
                    : "var(--muted)",

                borderBottom:
                  tab === key
                    ? "2px solid var(--ink)"
                    : "2px solid transparent",

                fontWeight:
                  tab === key ? 500 : 400,
              }}
            >
              {label}
            </button>
          ))}
      </nav>

      {/* ===============================================
          SALES RECORDS TABLE
      =============================================== */}

      {loading ? (
        <p role="status">
          Loading sales records…
        </p>
      ) : current.error ? (
        <div
          className="row"
          role="alert"
        >
          {current.error}

          <button
            className="btn2"
            onClick={() =>
              setVersion((n) => n + 1)
            }
          >
            Retry
          </button>
        </div>
      ) : data ? (
        <>
          {tab === "returns" &&
            !cards?.returns_available && (
              <p>
                Sales returns are not available yet.
              </p>
            )}

          <GridTable
            headers={headers}
            rows={data.data.map(
              (row, index) => [
                (data.pagination.page - 1) *
                  data.pagination.limit +
                  index +
                  1,

                display(row.number),

                display(row.customer_name),

                date(row.created_at),

                tab === "pl"
                  ? display(row.quantity)
                  : money(
                      row.order_value ??
                        row.amount
                    ),

                <Status
                  key="status"
                  row={row}
                />,

                <div
                  key="actions"
                  style={noWrap}
                >
                  <button
                    type="button"
                    className="btn2 sm"
                    onClick={() =>
                      setHistory([
                        {
                          tab,
                          row,
                        },
                      ])
                    }
                  >
                    View Details
                  </button>

                  <DownloadButton
                    tab={tab}
                    row={row}
                  />
                </div>,
              ]
            )}
          />

          {/* ===========================================
              PAGINATION
          =========================================== */}

          <div className="between">
            <small>
              Showing{" "}

              {data.data.length
                ? (data.pagination.page - 1) *
                    data.pagination.limit +
                  1
                : 0}

              –

              {data.data.length
                ? (data.pagination.page - 1) *
                    data.pagination.limit +
                  data.data.length
                : 0}

              {" "}of{" "}

              {data.pagination.total}

              {" "}records
            </small>

            <div className="row">
              <button
                className="btn2 sm"
                aria-label="Previous page"
                disabled={
                  !data.pagination.hasPreviousPage
                }
                onClick={() =>
                  setPage((p) => p - 1)
                }
              >
                <ChevronLeft />
              </button>

              <span className="primary">
                {page}
              </span>

              <small>
                of{" "}
                {Math.max(
                  1,
                  data.pagination.totalPages
                )}
              </small>

              <button
                className="btn2 sm"
                aria-label="Next page"
                disabled={
                  !data.pagination.hasNextPage
                }
                onClick={() =>
                  setPage((p) => p + 1)
                }
              >
                <ChevronRight />
              </button>
            </div>
          </div>
        </>
      ) : null}

      {/* ===============================================
          DETAILS MODAL
      =============================================== */}

      {history.length > 0 && (
        <SalesDetails
          key={
            history[history.length - 1].tab +
            "/" +
            history[history.length - 1].row.id
          }
          selected={
            history[history.length - 1]
          }
          companyId={companyId}
          branchId={branchId}
          close={() =>
            setHistory([])
          }
          open={(selection) =>
            setHistory((old) => [
              ...old,
              selection,
            ])
          }
          back={
            history.length > 1
              ? () =>
                  setHistory((old) =>
                    old.slice(0, -1)
                  )
              : undefined
          }
        />
      )}
    </section>
  );
}