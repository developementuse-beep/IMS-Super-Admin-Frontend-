"use client";

import {
  Fragment,
  useEffect,
  useState,
} from "react";

import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  ListFilter,
  CalendarDays,
  Truck,
  Receipt,
  RotateCcw,
} from "lucide-react";

import {
  GridTable,
  Modal,
  SearchBox,
} from "@/components/workspace/AdminKit";

// =====================================================
// COMMON GRN DOWNLOAD DROPDOWN
// =====================================================

import {
  GrnDownloadMenu,
} from "./LiveScreensBase";

// =====================================================
// PURCHASE API SERVICES
// =====================================================

import {
  getCompanyPurchases,
  getCompanyPurchaseInvoice,
  exportCompanyPurchases,
} from "@/services/companyPurchase.service";

import type {
  CompanyPurchases,
  PurchaseFilters,
  PurchaseParams,
  PurchaseInvoice,
  PurchaseSupplier,
} from "@/types/companyPurchase.types";

// =====================================================
// CONFIGURATION
// =====================================================

const PAGE_SIZE = 4;

const emptyFilters: PurchaseFilters = {
  search: "",
  branchId: "",
  supplierCode: "",
  fromDate: "",
  toDate: "",
};

// =====================================================
// COMMON HELPERS
// =====================================================

const money = (
  v: string | number | null | undefined,
) =>
  v == null
    ? "—"
    : Number(v).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      });

const dateLabel = (v?: string | null) =>
  v
    ? new Date(
        v.slice(0, 10) + "T00:00:00Z",
      ).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

// =====================================================
// TRIM RFQ AND GRN NUMBER — FRONTEND ONLY
// =====================================================

const shortNumber = (v?: string | null) =>
  v?.replace(
    /^((?:RFQ|GRN)-\d{4}-[\da-f]{8})-.*$/i,
    "$1",
  ) || "—";

const errorText = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Request failed.";

const vendorKey = (v: PurchaseSupplier) =>
  JSON.stringify([
    v.branchId,
    v.supplierCode,
  ]);

// =====================================================
// FETCH PURCHASE DATA
// =====================================================

function usePurchases(
  companyId: number,
  params: PurchaseParams,
  version: number,
  enabled = true,
) {
  const key = JSON.stringify([
    companyId,
    params,
    version,
  ]);

  const [result, setResult] = useState<{
    key: string;
    companyId: number;
    data?: CompanyPurchases;
    error?: string;
  }>();

  useEffect(() => {
    if (!enabled) return;

    const [id, p] = JSON.parse(key) as [
      number,
      PurchaseParams,
      number,
    ];

    const controller = new AbortController();

    getCompanyPurchases(
      id,
      p,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult({
            key,
            companyId: id,
            data,
          });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setResult({
            key,
            companyId: id,
            error: errorText(e),
          });
        }
      });

    return () => controller.abort();
  }, [key, enabled]);

  const current =
    enabled && result?.key === key
      ? result
      : undefined;

  return {
    data: current?.data,

    error: current?.error,

    loading: enabled && !current,

    previous:
      result?.companyId === companyId
        ? result.data
        : undefined,
  };
}

// =====================================================
// PAGINATION COMPONENT
// =====================================================

function Pages({
  page,
  totalPages,
  total,
  limit,
  change,
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  change: (page: number) => void;
}) {
  return (
    <div
      className="between"
      style={{
        flexWrap: "wrap",
        gap: 12,
      }}
    >
      <small>
        Showing{" "}
        {total
          ? Math.min(
              (page - 1) * limit + 1,
              total,
            )
          : 0}
        –
        {Math.min(page * limit, total)}
        {" of "}
        {total} records
      </small>

      <div
        className="row"
        style={{ gap: 8 }}
      >
        <button
          className="btn2"
          disabled={page <= 1}
          onClick={() => change(page - 1)}
        >
          Previous
        </button>

        <small>
          Page {page} of{" "}
          {Math.max(1, totalPages)}
        </small>

        <button
          className="btn2"
          disabled={page >= totalPages}
          onClick={() => change(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

// =====================================================
// ASYNC DOWNLOAD / EXPORT BUTTON
// =====================================================

function AsyncButton({
  label,
  run,
  primary = false,
  disabled = false,
}: {
  label: string;
  run: () => Promise<unknown>;
  primary?: boolean;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  return (
    <div>
      <button
        className={
          primary ? "primary" : "btn2"
        }
        disabled={busy || disabled}
        onClick={async () => {
          setBusy(true);

          setError("");

          try {
            await run();
          } catch (e) {
            setError(errorText(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download size={16} />

        {busy ? "Downloading…" : label}
      </button>

      {error && (
        <small role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

// =====================================================
// INVOICE ITEMS TABLE
// =====================================================

function InvoiceItems({
  invoice,
  full = false,
}: {
  invoice: PurchaseInvoice;
  full?: boolean;
}) {
  return (
    <GridTable
      headers={[
        "#",
        "Category",
        "Item",
        "Product Code / Model",
        "HSN Code",
        "Qty.",

        ...(full
          ? [
              "Price / Unit",
              "GST",
              "GRN",
            ]
          : []),

        "Value",
      ]}
      rows={invoice.items.map((item, i) => [
        i + 1,

        item.category || "—",

        item.itemName || "—",

        [
          item.productCode,
          item.modelNo,
        ]
          .filter(Boolean)
          .join(" / ") || "—",

        item.hsnCode || "—",

        item.quantity == null
          ? "—"
          : [
              Number(
                item.quantity,
              ).toLocaleString("en-IN", {
                maximumFractionDigits: 3,
              }),

              item.uom,
            ]
              .filter(Boolean)
              .join(" "),

        ...(full
          ? [
              money(item.unitPrice),

              item.gstPercent == null
                ? "—"
                : item.gstPercent + "%",

              shortNumber(item.grnNumber),
            ]
          : []),

        money(item.value),
      ])}
    />
  );
}

// =====================================================
// EXPANDED SUPPLIER INVOICE PANEL
// =====================================================

function InvoicePanel({
  companyId,
  vendor,
  filters,
  version,
}: {
  companyId: number;
  vendor: PurchaseSupplier;
  filters: PurchaseFilters;
  version: number;
}) {
  const [all, setAll] = useState(false);

  const [invoicePage, setInvoicePage] =
    useState(1);

  const [selected, setSelected] =
    useState("");

  const [detail, setDetail] = useState<{
    key: string;
    data?: PurchaseInvoice;
    error?: string;
  }>();

  const [modal, setModal] = useState(false);

  // ===================================================
  // FETCH ALL SUPPLIER INVOICES
  // ===================================================

  const more = usePurchases(
    companyId,

    {
      ...filters,

      branchId: String(vendor.branchId),

      supplierCode: vendor.supplierCode,

      page: 1,

      limit: 1,

      invoicePage,

      invoiceLimit: 20,
    },

    version,

    all,
  );

  const currentVendor = all
    ? more.data?.suppliers[0]
    : vendor;

  const invoices =
    currentVendor?.invoices ?? [];

  const selectedId = invoices.some(
    (i) => i.invoiceId === selected,
  )
    ? selected
    : invoices[0]?.invoiceId;

  // ===================================================
  // LATEST INVOICE DETAILS
  // ===================================================

  const cached = [
    currentVendor?.latestInvoice,
    vendor.latestInvoice,
  ].find(
    (i) =>
      i &&
      i.invoiceId === selectedId,
  );

  const branchId = vendor.branchId;

  const supplierCode = vendor.supplierCode;

  const detailKey = JSON.stringify([
    companyId,
    branchId,
    supplierCode,
    selectedId,
    version,
  ]);

  // ===================================================
  // GET SELECTED INVOICE DETAILS
  // ===================================================

  useEffect(() => {
    if (!selectedId || cached) {
      return;
    }

    const controller = new AbortController();

    getCompanyPurchaseInvoice(
      companyId,
      branchId,
      supplierCode,
      selectedId,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setDetail({
            key: detailKey,
            data,
          });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setDetail({
            key: detailKey,
            error: errorText(e),
          });
        }
      });

    return () => controller.abort();
  }, [
    companyId,
    branchId,
    supplierCode,
    selectedId,
    detailKey,
    cached,
  ]);

  const invoice =
    cached ||
    (
      detail?.key === detailKey
        ? detail.data
        : undefined
    );

  const detailError =
    detail?.key === detailKey
      ? detail.error
      : undefined;

  return (
    <div
      className="invoiceGrid"
      style={{
        padding: 8,
        display: "grid",
        gridTemplateColumns:
          "minmax(220px, 1fr) minmax(0, 2.5fr)",
        gap: 24,
      }}
    >
      {/* LEFT INVOICE LIST */}

      <div>
        <h2>Invoices</h2>

        {more.loading && (
          <p role="status">
            Loading invoices…
          </p>
        )}

        {more.error && (
          <p role="alert">
            {more.error}
          </p>
        )}

        {invoices.map((i) => (
          <button
            key={i.invoiceId}
            className={
              "btn2 " +
              (
                selectedId === i.invoiceId
                  ? "selected"
                  : ""
              )
            }
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              marginTop: 8,
            }}
            aria-pressed={
              selectedId === i.invoiceId
            }
            onClick={() => {
              setSelected(i.invoiceId);
              setModal(false);
            }}
          >
            <span
              className="row"
              style={{
                gap: 8,
                overflowWrap: "anywhere",
              }}
            >
              <FileText size={16} />

              {i.invoiceNumber}
            </span>

            {i.isLatest && (
              <small>Latest</small>
            )}
          </button>
        ))}

        {!more.loading &&
          !more.error &&
          !invoices.length && (
            <p>No invoices found.</p>
          )}

        {/* VIEW ALL INVOICES */}

        {(
          all ||
          vendor.totalInvoices >
            vendor.invoices.length
        ) && (
          <button
            className="link"
            style={{
              marginTop: 12,
              color: "var(--blue)",
            }}
            onClick={() => {
              setAll(!all);
              setInvoicePage(1);
              setSelected("");
              setModal(false);
            }}
          >
            {all
              ? "Show Less"
              : "View All Invoices"}
          </button>
        )}

        {all &&
          currentVendor &&
          currentVendor.invoicePagination
            .totalPages > 1 && (
            <Pages
              {...currentVendor.invoicePagination}
              change={(p) => {
                setInvoicePage(p);
                setSelected("");
                setModal(false);
              }}
            />
          )}
      </div>

      {/* RIGHT INVOICE DETAILS */}

      <div style={{ minWidth: 0 }}>
        {detailError ? (
          <p role="alert">
            {detailError}
          </p>
        ) : !invoice ? (
          selectedId ? (
            <p role="status">
              Loading invoice details…
            </p>
          ) : (
            <p>
              Select an invoice to view its details.
            </p>
          )
        ) : (
          <>
            <h2>
              Invoice: {invoice.invoiceNumber}
            </h2>

            <div
              className="between"
              style={{
                flexWrap: "wrap",
                gap: 8,
                margin: "8px 0 12px",
              }}
            >
              <small>
                Invoice Date:{" "}
                {dateLabel(invoice.invoiceDate)}

                {" · RFQ: "}

                {invoice.rfqNumbers
                  .map(shortNumber)
                  .join(", ") || "—"}
              </small>

              <b
                style={{
                  color: "var(--blue)",
                }}
              >
                Total Amount:{" "}

                {money(
                  invoice.totalPurchaseValue,
                )}
              </b>
            </div>

            <InvoiceItems invoice={invoice} />

            {/* VIEW FULL PURCHASE DETAILS */}

            <div
              className="row end"
              style={{
                justifyContent: "flex-end",
                marginTop: 12,
              }}
            >
              <button
                className="primary"
                onClick={() => setModal(true)}
              >
                View Full Purchase Details
              </button>
            </div>

            {/* ===========================================
                PURCHASE DETAILS MODAL
            =========================================== */}

            {modal && (
              <Modal
                title={
                  "Purchase Details: " +
                  invoice.invoiceNumber
                }
                close={() => setModal(false)}
              >
                <GridTable
                  headers={[
                    "Field",
                    "Value",
                  ]}
                  rows={[
                    [
                      "Store",
                      vendor.storeName,
                    ],

                    [
                      "Supplier",
                      invoice.supplierName,
                    ],

                    [
                      "Supplier Code",
                      invoice.supplierCode,
                    ],

                    [
                      "Invoice Date",
                      dateLabel(
                        invoice.invoiceDate,
                      ),
                    ],

                    [
                      "RFQ",

                      invoice.rfqNumbers
                        .map(shortNumber)
                        .join(", ") || "—",
                    ],

                    [
                      "Taxable Amount",
                      money(
                        invoice.totalTaxableAmount,
                      ),
                    ],

                    [
                      "GST Amount",
                      money(
                        invoice.totalGstAmount,
                      ),
                    ],

                    [
                      "Total Purchase Value",
                      money(
                        invoice.totalPurchaseValue,
                      ),
                    ],
                  ]}
                />

                {/* INVOICE ITEM DETAILS */}

                <InvoiceItems
                  invoice={invoice}
                  full
                />

                {/* =======================================
                    GRN & UPLOADED INVOICE
                    UPDATED DOWNLOAD DROPDOWN
                ======================================= */}

                <h3>
                  GRN & Uploaded Invoice
                </h3>

                <GridTable
                  headers={[
                    "GRN",
                    "Invoice File",
                    "Action",
                  ]}
                  rows={invoice.grns.map(
                    (g) => [
                      // GRN NUMBER

                      <span
                        key="grn"
                        title={g.grnNumber}
                      >
                        {shortNumber(
                          g.grnNumber,
                        )}
                      </span>,

                      // ORIGINAL INVOICE FILE

                      g.invoiceFile?.fileName ||
                        "—",

                      // COMMON DOWNLOAD DROPDOWN

                      <GrnDownloadMenu
                        key={g.id}
                        companyId={companyId}
                        branchId={branchId}
                        grnId={g.id}
                        grnNumber={g.grnNumber}
                        canDownloadInvoice={
                          Boolean(
                            g.invoiceFile?.fileName,
                          )
                        }
                        invoiceFileName={
                          g.invoiceFile?.fileName
                        }
                      />,
                    ],
                  )}
                />
              </Modal>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function CompanyPurchase(
  props: {
    companyId: number;
    query?: string;
  },
) {
  return (
    <PurchaseScreen
      key={props.companyId}
      {...props}
    />
  );
}

// =====================================================
// COMPANY PURCHASE SCREEN
// =====================================================

function PurchaseScreen({
  companyId,
  query = "",
}: {
  companyId: number;
  query?: string;
}) {
  const [filters, setFilters] =
    useState<PurchaseFilters>(
      emptyFilters,
    );

  const [filterOpen, setFilterOpen] =
    useState(false);

  const [dateOpen, setDateOpen] =
    useState(false);

  const [version, setVersion] =
    useState(0);

  const [expanded, setExpanded] =
    useState<string | null>(null);

  // ===================================================
  // PREPARE FILTERS
  // ===================================================

  const activeFilters = {
    ...filters,

    search:
      filters.search.trim() ||
      query.trim(),

    supplierCode:
      filters.supplierCode
        .trim()
        .toUpperCase(),
  };

  const filterKey = JSON.stringify(
    activeFilters,
  );

  const [paging, setPaging] = useState({
    key: "",
    page: 1,
  });

  const page =
    paging.key === filterKey
      ? paging.page
      : 1;

  const invalidDate = !!(
    filters.fromDate &&
    filters.toDate &&
    filters.fromDate > filters.toDate
  );

  // ===================================================
  // CALL BACKEND API
  // ===================================================

  const result = usePurchases(
    companyId,

    {
      ...activeFilters,

      page,

      limit: PAGE_SIZE,

      invoicePage: 1,

      invoiceLimit: 2,
    },

    version,

    !invalidDate,
  );

  const data = result.data;

  const metadata =
    data ?? result.previous;

  const summary = metadata?.summary;

  const vendors = data?.suppliers ?? [];

  const activeVendor =
    expanded === null
      ? (
          vendors[0]
            ? vendorKey(vendors[0])
            : ""
        )
      : expanded;

  // ===================================================
  // UPDATE FILTER
  // ===================================================

  const update = (
    key: keyof PurchaseFilters,
    value: string,
  ) => {
    setFilters((old) => ({
      ...old,

      [key]: value,
    }));

    setPaging({
      key: "",
      page: 1,
    });

    setExpanded(null);
  };

  // ===================================================
  // RENDER SCREEN
  // ===================================================

  return (
    <section
      style={{
        display: "grid",
        gap: 24,
        minWidth: 0,
      }}
    >
      {/* PAGE HEADER */}

      <div className="between">
        <h1>Purchase History</h1>
      </div>

      {/* ===============================================
          SUMMARY CARDS
      =============================================== */}

      <div className="stats">
        {[
          {
            label: "Total Suppliers",

            value: summary?.totalSuppliers,

            Icon: Truck,
          },

          {
            label: "Total Invoices",

            value: summary?.totalInvoices,

            Icon: Receipt,
          },

          {
            label: "Purchase Return",

            value: summary?.purchaseReturns,

            Icon: RotateCcw,
          },
        ].map(({ label, value, Icon }) => (
          <section
            className="stat box"
            key={label}
          >
            <i>
              <Icon />
            </i>

            <div
              className="between"
              style={{
                alignItems: "flex-end",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <div>
                <small>{label}</small>

                <strong>
                  {value?.toLocaleString(
                    "en-IN",
                  ) ?? "—"}
                </strong>
              </div>

              {label === "Purchase Return" && (
                <button
                  className="btn2"
                  disabled
                  title="Purchase return history API is not available yet"
                >
                  View Return
                </button>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* ===============================================
          SEARCH AND FILTER
      =============================================== */}

      <h2>Vendor-wise Purchase History</h2>

      <div
        className="between"
        style={{
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <SearchBox
          value={filters.search}
          set={(v) => update("search", v)}
          placeholder="Search by store code or store name"
        />

        <div
          className="row"
          style={{
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button
            className="btn2"
            aria-expanded={filterOpen}
            onClick={() =>
              setFilterOpen(!filterOpen)
            }
          >
            <ListFilter size={16} />

            Filters
          </button>

          <button
            className="btn2"
            aria-expanded={dateOpen}
            onClick={() =>
              setDateOpen(!dateOpen)
            }
          >
            <CalendarDays size={16} />

            Date
          </button>

          <AsyncButton
            label="Export"
            primary
            disabled={
              !data?.actions.canExport ||
              invalidDate
            }
            run={() =>
              exportCompanyPurchases(
                companyId,
                activeFilters,
              )
            }
          />
        </div>
      </div>

      {/* ===============================================
          STORE AND SUPPLIER FILTER
      =============================================== */}

      {filterOpen && (
        <div
          className="row box"
          style={{
            padding: 16,
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <label>
            Store

            <select
              value={filters.branchId}
              onChange={(e) =>
                update(
                  "branchId",
                  e.target.value,
                )
              }
            >
              <option value="">
                All Stores
              </option>

              {metadata?.filters.stores.map(
                (s) => (
                  <option
                    key={s.branchId}
                    value={s.branchId}
                  >
                    {s.storeName}

                    {" ("}

                    {s.storeCode}

                    {")"}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            Supplier Code

            <input
              value={filters.supplierCode}
              maxLength={100}
              onChange={(e) =>
                update(
                  "supplierCode",
                  e.target.value,
                )
              }
              placeholder="All Suppliers"
            />
          </label>

          <button
            className="btn2"
            onClick={() => {
              setFilters(emptyFilters);

              setPaging({
                key: "",
                page: 1,
              });

              setExpanded(null);
            }}
          >
            Clear Filters
          </button>
        </div>
      )}

      {/* ===============================================
          DATE FILTER
      =============================================== */}

      {dateOpen && (
        <div
          className="row box"
          style={{
            padding: 16,
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <label>
            From Date

            <input
              type="date"
              value={filters.fromDate}
              max={
                filters.toDate ||
                undefined
              }
              onChange={(e) =>
                update(
                  "fromDate",
                  e.target.value,
                )
              }
            />
          </label>

          <label>
            To Date

            <input
              type="date"
              value={filters.toDate}
              min={
                filters.fromDate ||
                undefined
              }
              onChange={(e) =>
                update(
                  "toDate",
                  e.target.value,
                )
              }
            />
          </label>

          <button
            className="btn2"
            onClick={() => {
              setFilters((f) => ({
                ...f,

                fromDate: "",

                toDate: "",
              }));

              setPaging({
                key: "",
                page: 1,
              });

              setExpanded(null);
            }}
          >
            Clear Date
          </button>
        </div>
      )}

      {/* ===============================================
          PURCHASE HISTORY TABLE
      =============================================== */}

      {invalidDate ? (
        <p role="alert">
          From Date cannot be after To Date.
        </p>
      ) : result.loading ? (
        <p role="status">
          Loading purchase history…
        </p>
      ) : result.error ? (
        <div role="alert">
          {result.error}{" "}

          <button
            className="btn2"
            onClick={() =>
              setVersion((v) => v + 1)
            }
          >
            Retry
          </button>
        </div>
      ) : (
        data && (
          <>
            <div
              className="tablewrap box history"
              style={{
                width: "100%",
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  minWidth: 900,
                }}
              >
                <thead>
                  <tr>
                    {[
                      "",
                      "S no.",
                      "Store",
                      "Supplier",
                      "Total Invoices",
                      "Total Purchase Value",
                      "Recent Invoice Date",
                    ].map((h, i) => (
                      <th key={i}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {vendors.length ? (
                    vendors.map(
                      (vendor, i) => {
                        const key =
                          vendorKey(vendor);

                        const opened =
                          activeVendor === key;

                        return (
                          <Fragment key={key}>
                            <tr>
                              {/* EXPAND BUTTON */}

                              <td>
                                <button
                                  aria-label={
                                    opened
                                      ? "Collapse invoices"
                                      : "Expand invoices"
                                  }
                                  aria-expanded={
                                    opened
                                  }
                                  onClick={() =>
                                    setExpanded(
                                      opened
                                        ? ""
                                        : key,
                                    )
                                  }
                                >
                                  {opened ? (
                                    <ChevronDown
                                      size={18}
                                    />
                                  ) : (
                                    <ChevronRight
                                      size={18}
                                    />
                                  )}
                                </button>
                              </td>

                              {/* SERIAL NUMBER */}

                              <td>
                                {
                                  (data.pagination.page -
                                    1) *
                                    data.pagination.limit +
                                    i +
                                    1
                                }
                              </td>

                              {/* STORE */}

                              <td>
                                {vendor.storeName}

                                <br />

                                <small>
                                  {vendor.storeCode}
                                </small>
                              </td>

                              {/* SUPPLIER */}

                              <td>
                                {vendor.supplierName}

                                <br />

                                <small>
                                  {vendor.supplierCode}
                                </small>
                              </td>

                              {/* TOTAL INVOICES */}

                              <td>
                                {vendor.totalInvoices}
                              </td>

                              {/* PURCHASE VALUE */}

                              <td>
                                {money(
                                  vendor.totalPurchaseValue,
                                )}
                              </td>

                              {/* RECENT INVOICE DATE */}

                              <td>
                                {dateLabel(
                                  vendor.recentInvoiceDate,
                                )}
                              </td>
                            </tr>

                            {/* ==========================
                                EXPANDED INVOICE DETAILS
                            ========================== */}

                            {opened && (
                              <tr className="expanded">
                                <td colSpan={7}>
                                  <InvoicePanel
                                    key={
                                      filterKey +
                                      ":" +
                                      version +
                                      ":" +
                                      key
                                    }
                                    companyId={
                                      companyId
                                    }
                                    vendor={
                                      vendor
                                    }
                                    filters={
                                      activeFilters
                                    }
                                    version={
                                      version
                                    }
                                  />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      },
                    )
                  ) : (
                    <tr>
                      <td
                        colSpan={7}
                        className="empty"
                      >
                        No purchase records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* BACKEND PAGINATION */}

            <Pages
              {...data.pagination}
              change={(p) => {
                setPaging({
                  key: filterKey,

                  page: p,
                });

                setExpanded(null);
              }}
            />
          </>
        )
      )}
    </section>
  );
}