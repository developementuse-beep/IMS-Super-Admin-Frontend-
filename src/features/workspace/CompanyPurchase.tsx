"use client";

import {
  Fragment,
  useState,
} from "react";

import {
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
} from "lucide-react";

import {
  csv,
  dateLabel,
  money,
} from "./demoData";

import {
  demoPurchases,
  itemsValue,
  type DemoInvoice,
} from "./commerceDemo";

import {
  ComingSoon,
  DemoPages,
  DemoStats,
  DocumentModal,
  FilterBar,
  ItemTable,
  emptyFilters,
  matches,
  pageSize,
} from "./CommerceDemoKit";

// =====================================================
// COMPANY PURCHASE HISTORY
// =====================================================

export default function CompanyPurchase({
  query = "",
}: {
  query?: string;
}) {
  const [filters, setFilters] =
    useState(emptyFilters);

  const [page, setPage] =
    useState(1);

  const [expanded, setExpanded] =
    useState(demoPurchases[0].id);

  const [selected, setSelected] =
    useState("");

  const [allInvoices, setAllInvoices] =
    useState(false);

  const [document, setDocument] =
    useState<DemoInvoice | null>(null);

  // ===================================================
  // FILTER PURCHASE DATA
  // ===================================================

  const rows = demoPurchases
    .map((vendor) => ({
      ...vendor,

      invoices: vendor.invoices.filter(
        (invoice) =>
          matches(
            filters,

            query,

            [
              vendor.store,
              vendor.storeCode,
              vendor.supplier,
              vendor.supplierCode,
              invoice.number,
            ].join(" "),

            invoice.date,

            vendor.store
          )
      ),
    }))
    .filter(
      (vendor) => vendor.invoices.length
    );

  const current = Math.min(
    page,
    Math.max(
      1,
      Math.ceil(rows.length / pageSize)
    )
  );

  const visible = rows.slice(
    (current - 1) * pageSize,
    current * pageSize
  );

  // ===================================================
  // MAIN DESIGN
  // ===================================================

  return (
    <section
      style={{
        display: "grid",
        gap: 24,
      }}
    >
      <div className="between">
        <h1>Purchase History</h1>

        <small>Demo data</small>
      </div>

      {/* ===============================================
          TOP CARDS
      =============================================== */}

      <DemoStats
  cards={[
    {
      label: "Total Suppliers",
      value: demoPurchases.length,
    },
    {
      label: "Total Invoices",
      value: demoPurchases.reduce(
        (sum, vendor) =>
          sum + vendor.invoices.length,
        0
      ),
    },
    {
      label: "Purchase Return",
      value: 0,
      action: (
        <ComingSoon label="View Return" />
      ),
    },
  ]}
/>

      {/* ===============================================
          SEARCH, FILTERS AND EXPORT
      =============================================== */}

      <h2>Vendor-wise Purchase History</h2>

      <FilterBar
        filters={filters}
        change={(value) => {
          setFilters(value);
          setPage(1);
        }}
        statuses={[
          ...new Set(
            demoPurchases.map(
              (vendor) => vendor.store
            )
          ),
        ]}
      >
        <button
          className="primary"
          onClick={() =>
            csv("DEMO-purchase-history", [
              [
                "Store",
                "Supplier",
                "Total Invoices",
                "Total Purchase Value",
                "Recent Invoice Date",
              ],

              ...rows.map((vendor) => [
                vendor.store,

                vendor.supplier,

                vendor.invoices.length,

                vendor.invoices.reduce(
                  (sum, invoice) =>
                    sum +
                    itemsValue(invoice.items),
                  0
                ),

                vendor.invoices[0].date,
              ]),
            ])
          }
        >
          <Download />
          Export
        </button>
      </FilterBar>

      {/* ===============================================
          PURCHASE HISTORY TABLE
      =============================================== */}

      <div className="tablewrap box history">
        <table>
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
              ].map((label, index) => (
                <th key={index}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visible.map(
              (vendor, index) => {
                const opened =
                  expanded === vendor.id;

                const invoice =
                  vendor.invoices.find(
                    (entry) =>
                      entry.number === selected
                  ) ||
                  vendor.invoices[0];

                return (
                  <Fragment key={vendor.id}>
                    <tr>
                      <td>
                        <button
                          aria-label={
                            opened
                              ? "Collapse supplier"
                              : "Expand supplier"
                          }
                          aria-expanded={opened}
                          onClick={() => {
                            setExpanded(
                              opened
                                ? ""
                                : vendor.id
                            );

                            setSelected("");

                            setAllInvoices(false);
                          }}
                        >
                          {opened ? (
                            <ChevronDown />
                          ) : (
                            <ChevronRight />
                          )}
                        </button>
                      </td>

                      <td>
                        {(current - 1) *
                          pageSize +
                          index +
                          1}
                      </td>

                      <td>
                        {vendor.store}

                        <small>
                          {vendor.storeCode}
                        </small>
                      </td>

                      <td>
                        {vendor.supplier}

                        <small>
                          {vendor.supplierCode}
                        </small>
                      </td>

                      <td>
                        {vendor.invoices.length}
                      </td>

                      <td>
                        {money(
                          vendor.invoices.reduce(
                            (sum, entry) =>
                              sum +
                              itemsValue(entry.items),
                            0
                          )
                        )}
                      </td>

                      <td>
                        {dateLabel(
                          vendor.invoices[0].date
                        )}
                      </td>
                    </tr>

                    {/* EXPANDED INVOICE SECTION */}

                    {opened && (
                      <tr className="expanded">
                        <td colSpan={7}>
                          <div
                            className="invoiceGrid"
                            style={{
                              padding: 8,
                            }}
                          >
                            {/* LEFT SIDE INVOICES */}

                            <div>
                              <h2>Invoices</h2>

                              {vendor.invoices
                                .slice(
                                  0,
                                  allInvoices
                                    ? vendor.invoices.length
                                    : 2
                                )
                                .map((entry, j) => (
                                  <button
                                    key={entry.number}
                                    className={
                                      "btn2 " +
                                      (
                                        entry.number ===
                                        invoice.number
                                          ? "selected"
                                          : ""
                                      )
                                    }
                                    onClick={() =>
                                      setSelected(
                                        entry.number
                                      )
                                    }
                                  >
                                    <span className="row">
                                      <FileText />

                                      {entry.number}
                                    </span>

                                    {j === 0 && (
                                      <small>
                                        Latest
                                      </small>
                                    )}
                                  </button>
                                ))}

                              {vendor.invoices.length > 2 && (
                                <button
                                  className="link"
                                  onClick={() =>
                                    setAllInvoices(
                                      !allInvoices
                                    )
                                  }
                                >
                                  {allInvoices
                                    ? "Show Less"
                                    : "View All Invoices"}
                                </button>
                              )}
                            </div>

                            {/* RIGHT SIDE INVOICE DETAILS */}

                            <div>
                              <h2>
                                Invoice: {invoice.number}
                              </h2>

                              <div className="between">
                                <small>
                                  Invoice Date:{" "}

                                  {dateLabel(
                                    invoice.date
                                  )}

                                  {" "}· RFQ:{" "}

                                  {invoice.rfq}
                                </small>

                                <b
                                  style={{
                                    color: "var(--blue)",
                                  }}
                                >
                                  Total Amount:{" "}

                                  {money(
                                    itemsValue(
                                      invoice.items
                                    )
                                  )}
                                </b>
                              </div>

                              <ItemTable
                                items={invoice.items}
                              />

                              <div className="row end">
                                <button
                                  className="primary"
                                  onClick={() =>
                                    setDocument(invoice)
                                  }
                                >
                                  View Full Purchase Details
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              }
            )}

            {!visible.length && (
              <tr>
                <td
                  colSpan={7}
                  className="empty"
                >
                  No purchase records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}

      <DemoPages
        page={current}
        total={rows.length}
        change={setPage}
      />

      {/* FULL PURCHASE DETAILS */}

      {document && (
        <DocumentModal
          number={document.number}
          items={document.items}
          close={() =>
            setDocument(null)
          }
        >
          <p>
            Invoice Date:{" "}

            {dateLabel(document.date)}

            {" "}· RFQ:{" "}

            {document.rfq}
          </p>

          <b>
            Total:{" "}

            {money(
              itemsValue(document.items)
            )}
          </b>
        </DocumentModal>
      )}
    </section>
  );
}