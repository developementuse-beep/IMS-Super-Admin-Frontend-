"use client";

import {
  Fragment,
  useState,
} from "react";

import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  FileText,
} from "lucide-react";

import {
  Tag,
  GridTable,
} from "@/components/workspace/AdminKit";

import {
  DemoStats,
  FilterBar,
  emptyFilters,
  actionRow,
} from "./CommerceDemoKit";

import SalesOrderDetails, {
  SalesPdfButton,
} from "./SalesOrderDetails";

import {
  getCompanyOverview,
  getCompanyOrders,
  overviewPath,
  ordersPath,
  parseOrderToken,
  orderToken,
  groupKey,
  docLink,
  label,
  money,
  dateLabel,
  statusLabel,
  useSalesResource,

  type CompanySalesTab,
  type CompanySalesFilters,
  type CompanyOrder,
  type SalesGroup,
  type Pagination,
} from "@/services/companySales.service";

// =====================================================
// SALES ORDER STATUS OPTIONS
// =====================================================

const statuses = [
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
];

// =====================================================
// BACKEND PAGINATION
// =====================================================

function Pages({
  pagination,
  change,
}: {
  pagination: Pagination;
  change: (page: number) => void;
}) {

  return (

    <div
      className="between"
      style={{
        flexWrap: "wrap",
        gap: 8,
      }}
    >

      <small>

        Showing{" "}

        {pagination.total
          ? (pagination.page - 1) *
              pagination.limit + 1
          : 0}

        –

        {Math.min(
          pagination.page *
            pagination.limit,
          pagination.total,
        )}

        {" of "}

        {pagination.total} records

      </small>

      <div
        className="row"
        style={{ gap: 8 }}
      >

        <button
          className="btn2"
          disabled={
            pagination.page <= 1
          }

          onClick={() =>
            change(pagination.page - 1)
          }
        >
          Previous
        </button>

        <small>

          Page {pagination.page} of{" "}

          {Math.max(
            1,
            pagination.total_pages,
          )}

        </small>

        <button
          className="btn2"
          disabled={
            pagination.page >=
              pagination.total_pages
          }

          onClick={() =>
            change(pagination.page + 1)
          }
        >
          Next
        </button>

      </div>

    </div>

  );

}

// =====================================================
// EXPANDED CUSTOMER SALES ORDERS
// =====================================================

function ExpandedOrders({

  companyId,

  group,

  tab,

  filters,

  open,

}: {

  companyId: string;

  group: SalesGroup;

  tab: CompanySalesTab;

  filters: CompanySalesFilters;

  open: (
    order: CompanyOrder,
    group: SalesGroup,
  ) => void;

}) {

  const [all, setAll] = useState(false);

  const [page, setPage] = useState(1);

  const [version, setVersion] = useState(0);

  // ===================================================
  // LIVE SALES ORDERS API
  // ===================================================

  const path = ordersPath(

    companyId,

    group,

    tab,

    filters,

    page,

    all ? 20 : 2,

  );

  const {
    data,
    error,
    loading,
  } = useSalesResource(

    path,

    getCompanyOrders,

    version,

  );

  return (

    <div
      style={{
        padding: "8px 0 8px 40px",
        minWidth: 680,
        display: "grid",
        gap: 12,
      }}
    >

      {loading ? (

        <p role="status">
          Loading sales orders…
        </p>

      ) : error ? (

        <div role="alert">

          {error}{" "}

          <button
            className="btn2"
            onClick={() =>
              setVersion((v) => v + 1)
            }
          >
            Retry
          </button>

        </div>

      ) : data && (

        <>

          <GridTable

            headers={[
              "S no.",
              "SO Number",
              "Date",
              "Value",
              "Status",
              "Actions",
            ]}

            rows={data.records.map(
              (order, index) => [

                // SERIAL NUMBER

                (
                  data.pagination.page - 1
                ) *
                data.pagination.limit +
                index +
                1,

                // SALES ORDER NUMBER

                <span
                  key="number"
                  className="row"
                >
                  <FileText />

                  {label(
                    order.so_number,
                    order.number,
                  )}

                </span>,

                // DATE

                dateLabel(
                  order.created_at ??
                    order.so_date ??
                    order.order_date,
                ),

                // ORDER VALUE

                money(
                  order.order_value ??
                    order.total_order_value ??
                    order.total_amount ??
                    order.amount,
                ),

                // STATUS

                <Tag
                  key="status"
                  label={statusLabel(
                    order.status_label ??
                      order.display_status ??
                      order.status,
                  )}
                />,

                // ACTION BUTTONS

                <div
                  key="actions"
                  style={actionRow}
                >

                  <button
                    className="btn2 sm"
                    onClick={() =>
                      open(order, group)
                    }
                  >
                    View Details
                  </button>

                  <SalesPdfButton
                    url={docLink(
                      order,
                      "pdf_url",
                    )}

                    name={label(
                      order.so_number,
                      order.number,
                    )}
                  />

                </div>,

              ],
            )}

          />

          {/* EXPANDED ORDERS PAGINATION */}

          {all &&
            data.pagination.total_pages > 1 && (

              <Pages
                pagination={data.pagination}
                change={setPage}
              />

            )}

          {/* VIEW ALL SALES ORDERS */}

          {(
            all ||
            data.pagination.total > 2
          ) && (

            <div className="row end">

              <button
                className="btn2 sm"

                onClick={() => {

                  setAll((v) => !v);

                  setPage(1);

                }}
              >

                {all
                  ? "Show Less"
                  : "View all SO"}

                <ArrowRight />

              </button>

            </div>

          )}

        </>

      )}

    </div>

  );

}

// =====================================================
// COMPANY SALES MAIN SCREEN
// =====================================================

export default function CompanySales({

  companyId,

  orderId,

  query = "",

  move,

}: {

  companyId: string;

  orderId?: string;

  query?: string;

  move: (path: string) => void;

}) {

  const [tab, setTab] =
    useState<CompanySalesTab>("sales");

  const [filters, setFilters] =
    useState(emptyFilters);

  const [paging, setPaging] = useState({
    key: "",
    page: 1,
  });

  const [expansion, setExpansion] =
    useState<{
      key: string;
      group: string;
    }>();

  const [version, setVersion] =
    useState(0);

  const [selected, setSelected] =
    useState<{
      token: string;
      url: string | null;
    }>();

  // ===================================================
  // COMPANY WISE NAVIGATION
  // ===================================================

  const base = companyId + "/sales";

  // ===================================================
  // ACTIVE FILTERS
  // ===================================================

  const activeFilters = {

    ...filters,

    search:
      filters.search.trim() ||
      query.trim(),

  };

  const filterKey = JSON.stringify([

    companyId,

    tab,

    activeFilters,

  ]);

  const page =
    paging.key === filterKey

      ? paging.page

      : 1;

  const invalidDate = !!(

    filters.from &&

    filters.to &&

    filters.from > filters.to

  );

  // ===================================================
  // LIVE COMPANY SALES DASHBOARD API
  // ===================================================

  const path =
    orderId || invalidDate

      ? null

      : overviewPath(

          companyId,

          tab,

          activeFilters,

          page,

        );

  const {
    data,
    error,
    loading,
  } = useSalesResource(

    path,

    getCompanyOverview,

    version,

  );

  const rows = data?.records ?? [];

  const expansionKey =
    filterKey + ":" + page;

  const expanded =
    expansion?.key === expansionKey

      ? expansion.group

      : rows[0]

        ? groupKey(rows[0])

        : "";

  const cards = data?.cards;

  // ===================================================
  // OPEN REAL SALES ORDER DETAILS
  // ===================================================

  function open(
    order: CompanyOrder,
    group: SalesGroup,
  ) {

    const token = orderToken({

      id: order.sales_order_id,

      branchId: group.branch_id,

      clientId: group.client_id,

    });

    setSelected({

      token,

      url: docLink(
        order,
        "details_url",
      ),

    });

    move(
      base + "/" + token,
    );

  }

  // ===================================================
  // SALES ORDER DETAILS SCREEN
  // ===================================================

  if (orderId) {

    const ref = parseOrderToken(
      orderId,
    );

    return ref ? (

      <SalesOrderDetails

        key={orderId}

        companyId={companyId}

        orderRef={ref}

        detailsUrl={
          selected?.token === orderId

            ? selected.url

            : null
        }

        back={() => {

          setVersion((v) => v + 1);

          move(base);

        }}

      />

    ) : (

      <div>

        <p role="alert">
          Invalid sales order link.
        </p>

        <button
          className="btn2"
          onClick={() => move(base)}
        >
          Back to Sales
        </button>

      </div>

    );

  }

  // ===================================================
  // MAIN SALES SCREEN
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

        <h1>Sales</h1>

        <button
          className="btn2"
          onClick={() =>
            setVersion((v) => v + 1)
          }
        >
          Refresh
        </button>

      </div>

      {/* ===============================================
          LIVE SALES CARDS
      =============================================== */}

      <DemoStats
        cards={[

          {
            label: "Total Customers",

            value:
              cards?.total_customers ??
              "—",
          },

          {
            label: "Pending Quotations",

            value:
              cards?.pending_quotations ??
              "—",
          },

          {
            label: "Active Sales Order",

            value:
              cards?.active_sales_orders ??
              "—",
          },

          {
            label: "Sales Returns",

            value: cards

              ? cards.sales_returns ??
                "Unavailable"

              : "—",

            action: (

              <button
                className="btn2 sm"
                disabled
                title="Sales return history API not available"
              >
                View Return
              </button>

            ),

          },

        ]}
      />

      {/* ===============================================
          SALES AND PENDING TABS
      =============================================== */}

      <nav

        aria-label="Sales sections"

        style={{
          display: "flex",
          gap: 24,
          borderBottom:
            "1px solid var(--line)",
        }}

      >

        {(
          ["sales", "pending"] as const
        ).map((key) => (

          <button

            key={key}

            aria-current={
              tab === key
                ? "page"
                : undefined
            }

            style={{

              padding: "12px 32px",

              borderBottom:
                tab === key

                  ? "2px solid var(--ink)"

                  : "2px solid transparent",

              color:
                tab === key

                  ? "var(--ink)"

                  : "var(--muted)",

            }}

            onClick={() => {

              setTab(key);

              setFilters(emptyFilters);

              setPaging({
                key: "",
                page: 1,
              });

              setExpansion(undefined);

            }}

          >

            {key === "sales"
              ? "Sales"
              : "Pending"}

          </button>

        ))}

      </nav>

      {/* SEARCH AND FILTERS */}

      <FilterBar

        filters={filters}

        statuses={statuses}

        change={(value) => {

          setFilters(value);

          setPaging({
            key: "",
            page: 1,
          });

          setExpansion(undefined);

        }}

      />

      {/* ===============================================
          CUSTOMER WISE SALES TABLE
      =============================================== */}

      {invalidDate ? (

        <p role="alert">
          From Date cannot be after To Date.
        </p>

      ) : loading ? (

        <p role="status">
          Loading sales history…
        </p>

      ) : error ? (

        <div role="alert">

          {error}{" "}

          <button
            className="btn2"
            onClick={() =>
              setVersion((v) => v + 1)
            }
          >
            Retry
          </button>

        </div>

      ) : data && (

        <>

          <div
            className="tablewrap box"
            style={{
              overflowX: "auto",
              width: "100%",
            }}
          >

            <table>

              <thead>

                <tr>

                  {[
                    "",
                    "S No.",
                    "Store",
                    "Customer Name",
                    "Total SO",
                    "Total Order Value",
                    "Total Invoice",
                    "Pending Value",
                    "Actions",
                  ].map((h, i) => (

                    <th key={i}>
                      {h}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {rows.map(
                  (group, index) => {

                    const key =
                      groupKey(group);

                    const opened =
                      expanded === key;

                    return (

                      <Fragment key={key}>

                        <tr>

                          {/* EXPAND BUTTON */}

                          <td>

                            <button
                              aria-expanded={
                                opened
                              }

                              aria-label={
                                opened

                                  ? "Collapse customer"

                                  : "Expand customer"
                              }

                              onClick={() =>
                                setExpansion({

                                  key: expansionKey,

                                  group:
                                    opened
                                      ? ""
                                      : key,

                                })
                              }
                            >

                              {opened

                                ? <ChevronDown />

                                : <ChevronRight />}

                            </button>

                          </td>

                          {/* SERIAL NUMBER */}

                          <td>

                            {
                              (
                                data.pagination.page - 1
                              ) *
                              data.pagination.limit +
                              index +
                              1
                            }

                          </td>

                          {/* STORE */}

                          <td>

                            {label(
                              group.store_name,
                            )}

                            <br />

                            <small>

                              {label(
                                group.store_code,
                              )}

                            </small>

                          </td>

                          {/* CUSTOMER */}

                          <td>

                            {label(
                              group.customer_name,
                            )}

                            <br />

                            <small>

                              {label(

                                group.customer_code,

                                group.client_code,

                              )}

                              {" · "}

                              {label(

                                group.gst_number,

                                group.customer_gst,

                                group.gst,

                              )}

                            </small>

                          </td>

                          {/* TOTAL SALES ORDERS */}

                          <td>
                            {group.total_so}
                          </td>

                          {/* TOTAL ORDER VALUE */}

                          <td>

                            {money(
                              group.total_order_value,
                            )}

                          </td>

                          {/* TOTAL INVOICES */}

                          <td>
                            {group.total_invoice}
                          </td>

                          {/* PENDING VALUE */}

                          <td>

                            {money(
                              group.pending_value,
                            )}

                          </td>

                          {/* APPROVAL STATUS */}

                          <td>

                            {group.action_required ? (

                              <span className="state wait">
                                Action required
                              </span>

                            ) : "—"}

                          </td>

                        </tr>

                        {/* EXPANDED SALES ORDERS */}

                        {opened && (

                          <tr className="expanded">

                            <td colSpan={9}>

                              <ExpandedOrders

                                key={
                                  expansionKey +
                                  ":" +
                                  version +
                                  ":" +
                                  key
                                }

                                companyId={
                                  companyId
                                }

                                group={group}

                                tab={tab}

                                filters={
                                  activeFilters
                                }

                                open={open}

                              />

                            </td>

                          </tr>

                        )}

                      </Fragment>

                    );

                  },
                )}

                {!rows.length && (

                  <tr>

                    <td
                      colSpan={9}
                      className="empty"
                    >
                      No sales records found.
                    </td>

                  </tr>

                )}

              </tbody>

            </table>

          </div>

          {/* BACKEND PAGINATION */}

          <Pages

            pagination={data.pagination}

            change={(p) => {

              setPaging({

                key: filterKey,

                page: p,

              });

              setExpansion(undefined);

            }}

          />

        </>

      )}

    </section>

  );

}