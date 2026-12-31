"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  GridTable,
  Modal,
  Tag,
} from "@/components/workspace/AdminKit";

import {
  protectedRequest,
} from "@/features/auth/session";

import {
  getApprovals,
  type ApprovalRow,
} from "@/services/approvals.service";

import {
  storePath,
} from "@/services/store.service";

import {
  storeListSchema,
} from "@/types/store.types";

import {
  download,
  invoiceDownload,
} from "@/services/screen.service";

import {
  Action,
  DecisionModal,
  RecordModal,
} from "./LiveScreens";

// =====================================================
// CONFIGURATION
// =====================================================

const SALES = "/sql/v3/sales";

const PAGE_SIZE = 10;

// =====================================================
// INLINE CSS
// =====================================================

const tableScrollStyle = {
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  overflowX: "auto" as const,
};

const actionRowStyle = {
  display: "flex",
  flexDirection: "row" as const,
  flexWrap: "nowrap" as const,
  alignItems: "center",
  justifyContent: "flex-start",
  gap: 8,
  width: "max-content",
  minWidth: "max-content",
  whiteSpace: "nowrap" as const,
};

const actionButtonStyle = {
  flexShrink: 0,
  width: "auto",
  minHeight: 38,
  whiteSpace: "nowrap" as const,
};

// =====================================================
// APPROVAL TABS
// =====================================================

const tabs = [
  ["all", "All"],
  ["rfq", "RFQ's"],
  ["grn", "GRN"],
  ["packing", "Packing List"],
  ["invoice", "Invoice"],
] as const;

type Tab = (typeof tabs)[number][0];

type SalesKind = "packing" | "invoice";

// =====================================================
// SALES APPROVAL TYPES
// =====================================================

type SalesRow = {
  kind: SalesKind;
  id: string;
  branchId: number;
  storeName: string;
  number: string;
  createdOn?: string | null;
  items: number;
  quantity: string;
  supplier?: string | null;
  status: string;
  canApprove: boolean;
  canReject: boolean;
  canDownload: boolean;
  canView: boolean;
  soNumber?: string | null;
};

type Row = ApprovalRow | SalesRow;

type Selection = {
  row: Row;
  action: "view" | "approve" | "reject" | "convert";
};

const isSales = (row: Row): row is SalesRow =>
  row.kind === "packing" ||
  row.kind === "invoice";

// =====================================================
// COMMON RESPONSE VALIDATION
// =====================================================

const numeric = z
  .union([
    z.number(),
    z.string().regex(/^-?\d+(\.\d+)?$/),
  ])
  .transform(Number)
  .pipe(z.number().finite());

const dbId = numeric.pipe(
  z.number().int().positive().max(2147483647),
);

const str = z.string().nullish();

const pagination = z.object({
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
});

const base = z.object({
  id: dbId,
  branch_id: dbId,
  created_at: str,
  so_number: str,
  customer_name: str,
  status_label: z.string(),
  total_products: numeric,
});

// =====================================================
// PACKING LIST API RESPONSE SCHEMA
// =====================================================

const packingSchema = z.object({
  success: z.literal(true),

  pagination,

  packing_lists: z.array(
    base.extend({
      company_id: dbId,

      packing_number: z.string(),

      total_quantity: numeric,

      quantity_by_unit: z
        .array(
          z.object({
            unit: z.string(),
            quantity: numeric,
          }),
        )
        .optional(),

      can_approve: z.boolean(),

      can_reject: z.boolean(),

      can_view_pl: z.boolean(),

      can_download_pl: z.boolean(),
    }),
  ),
});

// =====================================================
// SALES INVOICE API RESPONSE SCHEMA
// =====================================================

const invoiceSchema = z.object({
  success: z.literal(true),

  pagination,

  data: z.array(
    base.extend({
      invoice_no: z.string(),

      workflow_state: z.string(),

      total_amount: numeric,

      can_review: z.boolean(),

      can_download: z.boolean(),
    }),
  ),
});

// =====================================================
// COMMON HELPERS
// =====================================================

const message = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "Request failed.";

const display = (v: unknown) =>
  typeof v === "string" ||
  typeof v === "number"
    ? String(v)
    : "—";

const money = (n: number) =>
  n.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

const shortNumber = (s: string) =>
  s.replace(
    /^((?:RFQ|GRN)-\d{4}-[\da-f]{8})-.*$/i,
    "$1",
  );

// =====================================================
// GET SELECTED COMPANY STORES
// =====================================================

async function loadStores(
  companyId: number,
  signal: AbortSignal,
) {
  const { stores } = storeListSchema.parse(
    await protectedRequest(
      storePath(companyId),
      { signal },
    ),
  );

  if (
    stores.some(
      (s) => s.company_id !== companyId,
    )
  ) {
    throw new Error(
      "Unexpected company response.",
    );
  }

  return stores;
}

// =====================================================
// LOAD COMPANY-WISE PACKING LISTS AND INVOICES
// =====================================================

async function loadSales(
  companyId: number,
  stores: Awaited<ReturnType<typeof loadStores>>,
  kind: SalesKind,
  signal: AbortSignal,
): Promise<SalesRow[]> {
  const rows: SalesRow[] = [];

  for (const store of stores) {
    let totalPages = 1;

    for (
      let page = 1;
      page <= totalPages;
      page++
    ) {
      signal.throwIfAborted();

      const params = new URLSearchParams({
        branch_id: String(store.id),
        company_id: String(companyId),
        status: "all",
        page: String(page),
        limit: "100",
      });

      const path =
        SALES +
        (
          kind === "packing"
            ? "/packing-lists"
            : "/invoices"
        );

      const raw = await protectedRequest(
        path + "?" + params,
        { signal },
      );

      // ===============================================
      // PACKING LIST RECORDS
      // ===============================================

      if (kind === "packing") {
        const result = packingSchema.parse(raw);

        if (
          result.pagination.page !== page
        ) {
          throw new Error(
            "Invalid pagination.",
          );
        }

        totalPages =
          result.pagination.totalPages;

        for (const p of result.packing_lists) {
          if (
            p.branch_id !== store.id ||
            p.company_id !== companyId
          ) {
            throw new Error(
              "Unexpected packing list scope.",
            );
          }

          rows.push({
            kind,

            id: String(p.id),

            branchId: store.id,

            storeName: store.name,

            number: p.packing_number,

            createdOn: p.created_at,

            items: p.total_products,

            quantity:
              p.quantity_by_unit
                ?.map(
                  (q) =>
                    q.quantity +
                    " " +
                    q.unit,
                )
                .join(" / ") ||
              String(p.total_quantity),

            supplier: p.customer_name,

            status: p.status_label,

            canApprove: p.can_approve,

            canReject: p.can_reject,

            canView: p.can_view_pl,

            canDownload: p.can_download_pl,

            soNumber: p.so_number,
          });
        }
      } else {
        // =============================================
        // SALES INVOICE RECORDS
        // =============================================

        const result = invoiceSchema.parse(raw);

        if (
          result.pagination.page !== page
        ) {
          throw new Error(
            "Invalid pagination.",
          );
        }

        totalPages =
          result.pagination.totalPages;

        for (const p of result.data) {
          if (
            p.branch_id !== store.id
          ) {
            throw new Error(
              "Unexpected invoice scope.",
            );
          }

          if (
            ![
              "pending_approval",
              "completed",
              "rejected",
            ].includes(p.workflow_state)
          ) {
            continue;
          }

          rows.push({
            kind,

            id: String(p.id),

            branchId: store.id,

            storeName: store.name,

            number: p.invoice_no,

            createdOn: p.created_at,

            items: p.total_products,

            quantity: money(p.total_amount),

            supplier: p.customer_name,

            status: p.status_label,

            canApprove: p.can_review,

            canReject: p.can_review,

            canView: true,

            canDownload: p.can_download,

            soNumber: p.so_number,
          });
        }
      }
    }
  }

  return rows;
}

// =====================================================
// SALES DOCUMENT API PATHS
// =====================================================

function salesPath(
  row: SalesRow,
  type:
    | "detail"
    | "pdf"
    | "approve"
    | "reject",
) {
  const id = dbId.parse(row.id);

  // APPROVE / REJECT

  if (
    type === "approve" ||
    type === "reject"
  ) {
    return (
      SALES +
      (
        row.kind === "packing"
          ? "/packing-lists/"
          : "/invoices/"
      ) +
      id +
      "/" +
      type
    );
  }

  // PACKING LIST DETAILS / PDF

  if (row.kind === "packing") {
    return (
      SALES +
      "/pl/" +
      id +
      (
        type === "pdf"
          ? "/pdf"
          : "/json"
      )
    );
  }

  // INVOICE DETAILS / PDF

  return (
    SALES +
    "/invoices/" +
    id +
    (
      type === "pdf"
        ? "/pdf"
        : ""
    ) +
    "?branch_id=" +
    row.branchId
  );
}

// =====================================================
// PACKING LIST / INVOICE DETAILS MODAL
// =====================================================

function SalesRecordModal({
  row,
  close,
}: {
  row: SalesRow;
  close: () => void;
}) {
  const [result, setResult] = useState<{
    data?: Record<string, unknown>;
    error?: string;
  }>();

  useEffect(() => {
    const controller = new AbortController();

    protectedRequest(
      salesPath(row, "detail"),
      {
        signal: controller.signal,
      },
    )
      .then((raw) => {
        const envelope = z
          .object({
            success: z.literal(true),
          })
          .passthrough()
          .parse(raw);

        const data = z
          .record(
            z.string(),
            z.unknown(),
          )
          .parse(
            row.kind === "packing"
              ? envelope
              : envelope.data,
          );

        if (
          dbId.parse(data.id) !==
            Number(row.id) ||
          dbId.parse(data.branch_id) !==
            row.branchId
        ) {
          throw new Error(
            "Unexpected document response.",
          );
        }

        if (!controller.signal.aborted) {
          setResult({ data });
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setResult({
            error: message(e),
          });
        }
      });

    return () => controller.abort();
  }, [row]);

  const d = result?.data;

  const items = Array.isArray(d?.items)
    ? d.items.filter(
        (
          x,
        ): x is Record<string, unknown> =>
          !!x &&
          typeof x === "object" &&
          !Array.isArray(x),
      )
    : [];

  return (
    <Modal
      title={
        row.kind === "packing"
          ? "Packing List Details"
          : "Invoice Details"
      }
      close={close}
    >
      {!result ? (
        <p>Loading details…</p>
      ) : result.error ? (
        <p role="alert">
          {result.error}
        </p>
      ) : (
        d && (
          <>
            {/* DOCUMENT INFORMATION */}

            <GridTable
              headers={[
                "Field",
                "Value",
              ]}
              rows={[
                [
                  "Number",
                  row.number,
                ],

                [
                  "Store",
                  row.storeName,
                ],

                [
                  "Sales Order",
                  display(
                    d.so_number ??
                      row.soNumber,
                  ),
                ],

                [
                  "Customer",
                  display(
                    d.customer_name ??
                      row.supplier,
                  ),
                ],

                [
                  "Status",
                  <Tag
                    key="status"
                    label={display(
                      d.status_label ??
                        row.status,
                    )}
                  />,
                ],

                [
                  "Created on",
                  display(
                    d.created_at,
                  ).slice(0, 10),
                ],

                ...(row.kind === "packing"
                  ? [
                      [
                        "Total Packages",
                        display(
                          d.total_packages,
                        ),
                      ],

                      [
                        "Dispatch Type",
                        display(
                          d.dispatch_type,
                        ),
                      ],

                      [
                        "Delivery Challan",
                        display(
                          d.dc_number,
                        ),
                      ],

                      [
                        "Remarks",
                        display(
                          d.remarks,
                        ),
                      ],

                      [
                        "Rejection Reason",
                        display(
                          d.decision_reason,
                        ),
                      ],
                    ]
                  : [
                      [
                        "Packing List",
                        display(
                          d.packing_number,
                        ),
                      ],

                      [
                        "Delivery Challan",
                        display(
                          d.challan_number,
                        ),
                      ],

                      [
                        "E-Way Bill No.",
                        display(
                          d.eway_bill_no,
                        ),
                      ],

                      [
                        "E-Way Bill Date",
                        display(
                          d.eway_bill_date,
                        ),
                      ],

                      [
                        "Valid Until",
                        display(
                          d.eway_valid_until,
                        ),
                      ],

                      [
                        "Transporter",
                        display(
                          d.transporter_name,
                        ),
                      ],

                      [
                        "Vehicle Number",
                        display(
                          d.vehicle_number,
                        ),
                      ],

                      [
                        "Total Amount",
                        row.quantity,
                      ],

                      [
                        "Rejection Reason",
                        display(
                          d.rejection_reason,
                        ),
                      ],
                    ]),
              ]}
            />

            {/* DOCUMENT ITEMS */}

            <GridTable
              headers={[
                "Item",
                "Code",
                "Quantity",
                "Unit",

                row.kind === "packing"
                  ? "Batch / Package"
                  : "Amount",
              ]}
              rows={items.map((i) => [
                display(
                  i.product_name ??
                    i.item_description,
                ),

                display(
                  i.item_code ??
                    i.sku,
                ),

                display(i.quantity),

                display(
                  i.unit ??
                    i.uom,
                ),

                row.kind === "packing"
                  ? [
                      i.batch_no,
                      i.package_number,
                    ]
                      .filter(Boolean)
                      .join(" / ") || "—"
                  : display(i.amount),
              ])}
            />

            {/* DOCUMENT DOWNLOAD */}

            {row.canDownload && (
              <Action
                label="Download PDF"
                run={() =>
                  download(
                    salesPath(row, "pdf"),
                    row.number + ".pdf",
                  )
                }
              />
            )}
          </>
        )
      )}
    </Modal>
  );
}

// =====================================================
// PACKING LIST / INVOICE APPROVAL MODAL
// =====================================================

function SalesDecisionModal({
  row,
  action,
  close,
  done,
}: {
  row: SalesRow;

  action: "approve" | "reject";

  close: () => void;

  done: (notice: string) => void;
}) {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  return (
    <Modal
      title={
        (
          action === "approve"
            ? "Approve "
            : "Reject "
        ) +
        row.number
      }
      close={() => {
        if (!lock.current) {
          close();
        }
      }}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();

          if (lock.current) return;

          const reason = String(
            new FormData(
              e.currentTarget,
            ).get("reason") || "",
          ).trim();

          if (
            action === "reject" &&
            !reason
          ) {
            setError(
              "Rejection reason is required.",
            );

            return;
          }

          lock.current = true;

          setBusy(true);

          setError("");

          try {
            const result = z
              .object({
                success: z.literal(true),

                message: z
                  .string()
                  .optional(),
              })
              .parse(
                await protectedRequest(
                  salesPath(
                    row,
                    action,
                  ),
                  {
                    method: "PATCH",

                    data:
                      action === "reject"
                        ? { reason }
                        : {},
                  },
                ),
              );

            done(
              result.message ||
                "Operation completed successfully.",
            );
          } catch (e) {
            setError(message(e));
          } finally {
            lock.current = false;

            setBusy(false);
          }
        }}
      >
        {action === "reject" ? (
          <label>
            Rejection Reason

            <input
              name="reason"
              required
              maxLength={500}
              disabled={busy}
            />
          </label>
        ) : (
          <p>
            {row.kind === "packing"
              ? "Approve this packing list and create its Delivery Challan?"
              : "Approve and finalize this invoice?"}
          </p>
        )}

        {error && (
          <p role="alert">
            {error}
          </p>
        )}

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
            type="submit"
            className="primary"
            disabled={busy}
          >
            {busy
              ? "Saving…"
              : action === "approve"
                ? "Approve"
                : "Reject"}
          </button>
        </footer>
      </form>
    </Modal>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function LiveApprovals(
  props: {
    companyId: number;
    query: string;
    move: (path: string) => void;
  },
) {
  return (
    <ApprovalsScreen
      key={props.companyId}
      {...props}
    />
  );
}

// =====================================================
// APPROVALS SCREEN
// =====================================================

function ApprovalsScreen({
  companyId,
  query,
  move,
}: {
  companyId: number;
  query: string;
  move: (path: string) => void;
}) {
  const [tab, setTab] =
    useState<Tab>("all");

  const [branch, setBranch] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [version, setVersion] =
    useState(0);

  const [selected, setSelected] =
    useState<Selection | null>(null);

  const [notice, setNotice] =
    useState("");

  const [result, setResult] =
    useState<{
      version: number;

      rows: Row[];

      branches: [number, string][];

      errors: {
        group: "purchase" | SalesKind;
        text: string;
      }[];
    }>();

  // ===================================================
  // FETCH ALL APPROVALS
  // ===================================================

  useEffect(() => {
    const controller =
      new AbortController();

    const signal =
      controller.signal;

    const stores = loadStores(
      companyId,
      signal,
    );

    Promise.allSettled([
      getApprovals(
        companyId,
        signal,
      ),

      stores.then((s) =>
        loadSales(
          companyId,
          s,
          "packing",
          signal,
        ),
      ),

      stores.then((s) =>
        loadSales(
          companyId,
          s,
          "invoice",
          signal,
        ),
      ),

      stores,
    ]).then(
      ([
        purchase,
        packing,
        invoice,
        storeResult,
      ]) => {
        if (signal.aborted) return;

        const rows: Row[] = [];

        const errors: NonNullable<
          typeof result
        >["errors"] = [];

        for (const [
          group,
          response,
        ] of [
          ["purchase", purchase],
          ["packing", packing],
          ["invoice", invoice],
        ] as const) {
          if (
            response.status ===
            "fulfilled"
          ) {
            rows.push(
              ...response.value,
            );
          } else {
            errors.push({
              group,
              text: message(
                response.reason,
              ),
            });
          }
        }

        const branches =
          new Map<number, string>();

        if (
          storeResult.status ===
          "fulfilled"
        ) {
          for (
            const s of storeResult.value
          ) {
            branches.set(
              s.id,
              s.name,
            );
          }
        }

        for (const r of rows) {
          branches.set(
            r.branchId,
            r.storeName,
          );
        }

        // REMOVE DUPLICATE RECORDS

        const unique = [
          ...new Map(
            rows.map((r) => [
              r.kind + ":" + r.id,
              r,
            ]),
          ).values(),
        ];

        // PENDING APPROVAL FIRST

        unique.sort(
          (a, b) =>
            Number(
              b.canApprove ||
                b.canReject,
            ) -
              Number(
                a.canApprove ||
                  a.canReject,
              ) ||
            (
              b.createdOn || ""
            ).localeCompare(
              a.createdOn || "",
            ),
        );

        setResult({
          version,

          rows: unique,

          branches: [
            ...branches,
          ],

          errors,
        });
      },
    );

    return () =>
      controller.abort();
  }, [companyId, version]);

  // ===================================================
  // FILTER DATA
  // ===================================================

  const ready =
    result?.version === version;

  const rows =
    ready
      ? result.rows
      : [];

  const branches =
    ready
      ? result.branches
      : [];

  const errors =
    ready
      ? result.errors.filter(
          (e) =>
            tab === "all" ||
            e.group === tab ||
            (
              e.group === "purchase" &&
              (
                tab === "rfq" ||
                tab === "grn"
              )
            ),
        )
      : [];

  const search =
    query.trim().toLowerCase();

  const filtered = rows.filter(
    (r) =>
      (
        tab === "all" ||
        r.kind === tab
      ) &&
      (
        !branch ||
        String(r.branchId) === branch
      ) &&
      [
        r.number,

        r.supplier,

        r.storeName,

        r.status,

        isSales(r)
          ? r.soNumber
          : r.invoiceNumber,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );

  // ===================================================
  // PAGINATION
  // ===================================================

  const totalPages = Math.max(
    1,
    Math.ceil(
      filtered.length / PAGE_SIZE,
    ),
  );

  const currentPage = Math.min(
    page,
    totalPages,
  );

  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,

    currentPage * PAGE_SIZE,
  );

  // ===================================================
  // REFRESH HANDLERS
  // ===================================================

  const refresh = () =>
    setVersion((v) => v + 1);

  const close = () =>
    setSelected(null);

  const done = (
    text =
      "Operation completed successfully.",
  ) => {
    close();

    setNotice(text);

    refresh();
  };

  // ===================================================
  // RENDER APPROVALS SCREEN
  // ===================================================

  return (
    <>
      {/* PAGE HEADER */}

      <div className="between">
        <h1>Approvals</h1>

        <button
          className="primary"
          onClick={() =>
            move(
              companyId + "/add-store",
            )
          }
        >
          Add Store
        </button>
      </div>

      {/* APPROVAL TABS */}

      <nav
        className="tabs"
        aria-label="Approval categories"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}

            className={
              id === tab
                ? "primary"
                : ""
            }

            aria-pressed={
              id === tab
            }

            onClick={() => {
              setTab(id);

              setPage(1);

              setNotice("");
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* STORE FILTER */}

      <div className="row">
        <label>
          Store

          <select
            value={branch}
            onChange={(e) => {
              setBranch(
                e.target.value,
              );

              setPage(1);
            }}
          >
            <option value="">
              All Stores
            </option>

            {branches.map(
              ([id, name]) => (
                <option
                  key={id}
                  value={id}
                >
                  {name}
                </option>
              ),
            )}
          </select>
        </label>

        <button
          className="btn2"
          disabled={!ready}
          onClick={refresh}
        >
          Refresh
        </button>
      </div>

      {/* SUCCESS MESSAGE */}

      {notice && (
        <p role="status">
          {notice}
        </p>
      )}

      {/* INDIVIDUAL API ERRORS */}

      {errors.map((e) => (
        <p
          key={e.group}
          role="alert"
        >
          {e.group === "purchase"
            ? "RFQ / GRN"
            : e.group === "packing"
              ? "Packing List"
              : "Invoice"}

          {": "}

          {e.text}
        </p>
      ))}

      {/* APPROVALS TABLE */}

      {!ready ? (
        <p role="status">
          Loading approvals…
        </p>
      ) : (
        <>
          {/* HORIZONTAL SCROLL CONTAINER */}

          <div style={tableScrollStyle}>
            <GridTable
              headers={[
                "S no.",

                tab === "all"
                  ? "Related to"
                  : tab === "rfq"
                    ? "RFQ Number"
                    : tab === "grn"
                      ? "GRN Number"
                      : tab === "packing"
                        ? "Packing List Number"
                        : "Invoice Number",

                "Created on",

                "Items",

                tab === "invoice"
                  ? "Invoice Value"
                  : tab === "all"
                    ? "Quantity / Value"
                    : "Total Quantity",

                tab === "packing" ||
                tab === "invoice"
                  ? "Customer"
                  : tab === "all"
                    ? "Supplier / Customer"
                    : "Supplier",

                "Status",

                "Action",
              ]}

              rows={visible.map(
                (r, i) => [
                  // SERIAL NUMBER

                  (currentPage - 1) *
                    PAGE_SIZE +
                    i +
                    1,

                  // DOCUMENT NUMBER

                  <div key="number">
                    <div title={r.number}>
                      {shortNumber(
                        r.number,
                      )}
                    </div>

                    <small>
                      {r.storeName}
                    </small>

                    {isSales(r) &&
                      r.soNumber && (
                        <div>
                          <small>
                            {r.soNumber}
                          </small>
                        </div>
                      )}
                  </div>,

                  // CREATED DATE

                  r.createdOn?.slice(
                    0,
                    10,
                  ) || "—",

                  // ITEMS

                  r.items,

                  // QUANTITY / INVOICE VALUE

                  r.quantity,

                  // SUPPLIER / CUSTOMER

                  r.supplier || "—",

                  // STATUS

                  <Tag
                    key="status"
                    label={r.status}
                  />,

                  // ===================================
                  // ACTION BUTTONS - SINGLE LINE
                  // ===================================

                  <div
                    key={
                      r.kind +
                      ":" +
                      r.id
                    }
                    style={actionRowStyle}
                  >
                    {/* VIEW DOCUMENT */}

                    <button
                      className="btn2"

                      style={
                        actionButtonStyle
                      }

                      disabled={
                        isSales(r) &&
                        !r.canView
                      }

                      onClick={() =>
                        setSelected({
                          row: r,

                          action: "view",
                        })
                      }
                    >
                      {r.kind === "rfq"
                        ? "Open"
                        : "View"}
                    </button>

                    {/* APPROVE */}

                    {r.canApprove && (
                      <button
                        className="primary"

                        style={
                          actionButtonStyle
                        }

                        onClick={() =>
                          setSelected({
                            row: r,

                            action:
                              "approve",
                          })
                        }
                      >
                        Approve
                      </button>
                    )}

                    {/* REJECT */}

                    {r.canReject && (
                      <button
                        className="btn2"

                        style={
                          actionButtonStyle
                        }

                        onClick={() =>
                          setSelected({
                            row: r,

                            action:
                              "reject",
                          })
                        }
                      >
                        Reject
                      </button>
                    )}

                    {/* EXISTING CONVERT GRN */}

                    {!isSales(r) &&
                      r.kind === "rfq" &&
                      r.status ===
                        "Action Due" && (
                        <button
                          className="btn2"

                          style={
                            actionButtonStyle
                          }

                          disabled

                          title="GRN creation requires employee permission"
                        >
                          Convert GRN
                        </button>
                      )}

                    {/* EXISTING CONVERT PURCHASE */}

                    {!isSales(r) &&
                      r.canConvertPurchase && (
                        <button
                          className="btn2"

                          style={
                            actionButtonStyle
                          }

                          onClick={() =>
                            setSelected({
                              row: r,

                              action:
                                "convert",
                            })
                          }
                        >
                          Convert Purchase
                        </button>
                      )}

                    {/* PDF DOWNLOAD */}

                    {r.canDownload &&
                      (
                        isSales(r) ? (
                          <div
                            style={{
                              flexShrink: 0,
                              width: "max-content",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <Action
                              label="Download PDF"

                              run={() =>
                                download(
                                  salesPath(
                                    r,
                                    "pdf",
                                  ),

                                  r.number +
                                    ".pdf",
                                )
                              }
                            />
                          </div>
                        ) : (
                          r.kind === "grn" && (
                            <div
                              style={{
                                flexShrink: 0,
                                width: "max-content",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <Action
                                label="Download Invoice"

                                run={() =>
                                  invoiceDownload(
                                    r.id,

                                    r.fileName ||
                                      "invoice",
                                  )
                                }
                              />
                            </div>
                          )
                        )
                      )}
                  </div>,
                ],
              )}
            />
          </div>

          {/* PAGINATION */}

          <div className="between">
            <button
              className="btn2"

              disabled={
                currentPage === 1
              }

              onClick={() =>
                setPage(
                  currentPage - 1,
                )
              }
            >
              Previous
            </button>

            <small>
              Page {currentPage} of{" "}
              {totalPages}
            </small>

            <button
              className="btn2"

              disabled={
                currentPage ===
                totalPages
              }

              onClick={() =>
                setPage(
                  currentPage + 1,
                )
              }
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* DOCUMENT MODALS */}

      {selected &&
        (
          isSales(selected.row) ? (
            // PACKING LIST / INVOICE

            selected.action ===
            "view" ? (
              <SalesRecordModal
                row={selected.row}

                close={close}
              />
            ) : (
              selected.action !==
                "convert" && (
                <SalesDecisionModal
                  row={selected.row}

                  action={
                    selected.action
                  }

                  close={close}

                  done={done}
                />
              )
            )
          ) : (
            // EXISTING RFQ / GRN

            selected.action ===
            "view" ? (
              <RecordModal
                kind={
                  selected.row.kind
                }

                recordId={
                  selected.row.id
                }

                close={close}
              />
            ) : (
              <DecisionModal
                decision={{
                  kind:
                    selected.row.kind,

                  id:
                    selected.row.id,

                  action:
                    selected.action,
                }}

                close={close}

                done={() =>
                  done()
                }
              />
            )
          )
        )}
    </>
  );
}