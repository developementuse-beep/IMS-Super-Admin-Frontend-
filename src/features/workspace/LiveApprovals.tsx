"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  GridTable,
  Tag,
} from "@/components/workspace/AdminKit";

import {
  getApprovals,
  type ApprovalRow,
} from "@/services/approvals.service";

import {
  invoiceDownload,
} from "@/services/screen.service";

import {
  Action,
  DecisionModal,
  RecordModal,
} from "./LiveScreensBase";

// ==========================================
// APPROVAL TABS
// ==========================================

const tabs = [
  ["all", "All"],
  ["rfq", "RFQ's"],
  ["grn", "GRN"],
  ["packing", "Packing List"],
  ["invoice", "Invoice"],
] as const;

type Tab = (typeof tabs)[number][0];

type Selection = {
  row: ApprovalRow;

  action:
    | "view"
    | "approve"
    | "reject"
    | "convert";
};

// ==========================================
// SHORT RFQ AND GRN NUMBER
// ==========================================

const shortNumber = (value: string) =>
  value.replace(
    /^((?:RFQ|GRN)-\d{4}-[\da-f]{8})-.*$/i,
    "$1",
  );

const PAGE_SIZE = 10;

// ==========================================
// MAIN APPROVAL COMPONENT
// ==========================================

export default function LiveApprovals({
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
      companyId: number;
      version: number;
      rows: ApprovalRow[];
      error?: string;
    }>();

  // ========================================
  // FETCH APPROVAL RECORDS
  // ========================================

  useEffect(() => {

    const controller =
      new AbortController();

    getApprovals(
      companyId,
      controller.signal,
    )
      .then((rows) => {

        if (!controller.signal.aborted) {

          setResult({
            companyId,
            version,
            rows,
          });
        }
      })
      .catch((error: unknown) => {

        if (!controller.signal.aborted) {

          setResult({
            companyId,
            version,
            rows: [],

            error:
              error instanceof Error
                ? error.message
                : "Could not load approvals.",
          });
        }
      });

    return () => controller.abort();

  }, [companyId, version]);

  const ready =
    result?.companyId === companyId &&
    result.version === version;

  const rows = ready
    ? result.rows
    : [];

  // ========================================
  // STORE FILTER
  // ========================================

  const branches = [
    ...new Map(
      rows.map((row) => [
        row.branchId,
        row.storeName,
      ]),
    ),
  ];

  const search =
    query.trim().toLowerCase();

  // ========================================
  // TAB AND SEARCH FILTERS
  // ========================================

  const filtered = rows.filter((row) => {

    const matchesTab =
      tab === "all" ||
      tab === row.kind ||
      (
        tab === "invoice" &&
        row.kind === "grn" &&
        row.canDownload
      );

    return (
      matchesTab &&

      (
        !branch ||
        String(row.branchId) === branch
      ) &&

      [
        row.number,
        row.supplier,
        row.storeName,
        row.status,
        row.invoiceNumber,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search)
    );
  });

  // ========================================
  // PAGINATION
  // ========================================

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

  function refresh() {
    setVersion((value) => value + 1);
  }

  // ========================================
  // SCREEN
  // ========================================

  return (
    <>

      {/* PAGE HEADER */}

      <div className="between">

        <h1>Approvals</h1>

        <button
          className="primary"
          onClick={() =>
            move(companyId + "/add-store")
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
              id === tab ? "primary" : ""
            }

            aria-pressed={id === tab}

            onClick={() => {
              setTab(id);
              setPage(1);
            }}
          >
            {label}
          </button>

        ))}

      </nav>

      {tab === "packing" ? (

        <p>
          Packing List API is not available yet.
        </p>

      ) : (

        <>

          {/* FILTERS */}

          <div className="row">

            <label>

              Store

              <select
                value={branch}

                onChange={(event) => {
                  setBranch(
                    event.target.value,
                  );

                  setPage(1);
                }}
              >

                <option value="">
                  All Stores
                </option>

                {branches.map(([id, name]) => (

                  <option
                    key={id}
                    value={id}
                  >
                    {name}
                  </option>

                ))}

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

          {tab === "invoice" && (

            <small>
              Uploaded GRN invoices
              (view and download).
            </small>

          )}

          {/* LOADING AND ERROR HANDLING */}

          {!ready ? (

            <p role="status">
              Loading approvals…
            </p>

          ) : result.error ? (

            <div role="alert">

              {result.error}

              <button
                className="btn2"
                onClick={refresh}
              >
                Retry
              </button>

            </div>

          ) : (

            <>

              {/* APPROVAL TABLE */}

              <GridTable

                headers={[
                  "S no.",

                  tab === "all"
                    ? "Related to"

                    : tab === "rfq"
                      ? "RFQ Number"

                      : tab === "grn"
                        ? "GRN Number"

                        : "Invoice Number",

                  "Created on",
                  "Items",
                  "Total Quantity",
                  "Supplier",
                  "Status",
                  "Action",
                ]}

                rows={visible.map((row, index) => [

                  // SERIAL NUMBER

                  (currentPage - 1) *
                    PAGE_SIZE + index + 1,

                  // RECORD NUMBER AND STORE

                  <div key="number">

                    <div title={row.number}>

                      {tab === "invoice"
                        ? row.invoiceNumber || "—"
                        : shortNumber(row.number)}

                    </div>

                    <small>
                      {row.storeName}
                    </small>

                  </div>,

                  // CREATED DATE

                  row.createdOn?.slice(0, 10)
                    || "—",

                  // TOTAL ITEMS

                  row.items,

                  // TOTAL QUANTITY

                  row.quantity,

                  // SUPPLIER

                  row.supplier || "—",

                  // STATUS

                  <Tag
                    key="status"
                    label={row.status}
                  />,

                  // ACTION BUTTONS

                  <div
                    key="actions"

                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "nowrap",
                      gap: 8,
                    }}
                  >

                    {/* VIEW */}

                    <button
                      className="btn2"

                      onClick={() =>
                        setSelected({
                          row,
                          action: "view",
                        })
                      }
                    >
                      {tab === "rfq"
                        ? "Open"
                        : "View"}
                    </button>

                    {/* APPROVE */}

                    {tab !== "invoice" &&
                      row.canApprove && (

                        <button
                          className="primary"

                          onClick={() =>
                            setSelected({
                              row,
                              action: "approve",
                            })
                          }
                        >
                          Approve
                        </button>

                      )}

                    {/* REJECT */}

                    {tab !== "invoice" &&
                      row.canReject && (

                        <button
                          className="btn2"

                          onClick={() =>
                            setSelected({
                              row,
                              action: "reject",
                            })
                          }
                        >
                          Reject
                        </button>

                      )}

                    {/* CONVERT RFQ TO GRN */}

                    {tab !== "invoice" &&
                      row.kind === "rfq" &&
                      row.status === "Action Due" && (

                        <button
                          className="btn2"
                          disabled
                          title="GRN creation requires employee permission"
                        >
                          Convert GRN
                        </button>

                      )}

                    {/* CONVERT GRN TO PURCHASE */}

                    {tab !== "invoice" &&
                      row.canConvertPurchase && (

                        <button
                          className="btn2"

                          onClick={() =>
                            setSelected({
                              row,
                              action: "convert",
                            })
                          }
                        >
                          Convert Purchase
                        </button>

                      )}

                    {/* DOWNLOAD INVOICE */}

                    {tab === "invoice" &&
                      row.canDownload && (

                        <Action
                          label="Download Invoice"

                          run={() =>
                            invoiceDownload(
                              row.id,

                              row.fileName ||
                                "invoice",
                            )
                          }
                        />

                      )}

                  </div>,

                ])}

              />

              {/* PAGINATION */}

              <div className="between">

                <button
                  className="btn2"

                  disabled={currentPage === 1}

                  onClick={() =>
                    setPage(currentPage - 1)
                  }
                >
                  Previous
                </button>

                <small>
                  Page {currentPage} of {totalPages}
                </small>

                <button
                  className="btn2"

                  disabled={
                    currentPage === totalPages
                  }

                  onClick={() =>
                    setPage(currentPage + 1)
                  }
                >
                  Next
                </button>

              </div>

            </>

          )}

        </>

      )}

      {/* VIEW AND APPROVAL POPUPS */}

      {selected && (

        selected.action === "view" ? (

          <RecordModal

            kind={selected.row.kind}

            recordId={selected.row.id}

            close={() =>
              setSelected(null)
            }

          />

        ) : (

          <DecisionModal

            decision={{
              kind: selected.row.kind,

              id: selected.row.id,

              action: selected.action,
            }}

            close={() =>
              setSelected(null)
            }

            done={() => {

              setSelected(null);

              setNotice(
                "Operation completed successfully.",
              );

              refresh();

            }}

          />

        )

      )}

    </>
  );
}