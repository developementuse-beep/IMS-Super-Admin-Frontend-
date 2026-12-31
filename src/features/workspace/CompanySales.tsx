"use client";

import {
  Fragment,
  useState,
} from "react";

import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
} from "lucide-react";

import {
  Tag,
  GridTable,
} from "@/components/workspace/AdminKit";

import {
  dateLabel,
  money,
} from "./demoData";

import {
  demoSales,
  type DemoOrder,
} from "./commerceDemo";

import {
  ComingSoon,
  DemoPages,
  DemoStats,
  FilterBar,
  actionRow,
  emptyFilters,
  exportDocument,
  matches,
  pageSize,
} from "./CommerceDemoKit";

import SalesOrderDetails from "./SalesOrderDetails";

// =====================================================
// TOTAL ORDER VALUE
// =====================================================

const value = (orders: DemoOrder[]) =>
  orders.reduce(
    (sum, order) =>
      sum + order.amount,
    0
  );

// =====================================================
// COMPANY SALES SCREEN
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
    useState<"sales" | "pending">("sales");

  const [filters, setFilters] =
    useState(emptyFilters);

  const [page, setPage] =
    useState(1);

  const [expanded, setExpanded] =
    useState(demoSales[0].id);

  const [allOrders, setAllOrders] =
    useState(false);

  const base =
    companyId + "/sales";

  const orders = demoSales.flatMap(
    (group) => group.orders
  );

  // ===================================================
  // FILTER SALES DATA
  // ===================================================

  const rows = demoSales
    .map((group) => ({
      ...group,

      orders: group.orders.filter(
        (order) =>
          (
            tab !== "pending" ||
            order.status === "Pending"
          ) &&
          matches(
            filters,

            query,

            [
              group.store,
              group.storeCode,
              group.customer,
              group.customerCode,
              order.number,
            ].join(" "),

            order.date,

            order.status
          )
      ),
    }))
    .filter(
      (group) => group.orders.length
    );

  const current = Math.min(
    page,
    Math.max(
      1,
      Math.ceil(
        rows.length / pageSize
      )
    )
  );

  const visible = rows.slice(
    (current - 1) * pageSize,
    current * pageSize
  );

  // ===================================================
  // SALES ORDER DETAILS SCREEN
  // ===================================================

  if (orderId) {
    const group = demoSales.find(
      (group) =>
        group.orders.some(
          (order) =>
            order.number === orderId
        )
    );

    const order = group?.orders.find(
      (order) =>
        order.number === orderId
    );

    return group && order ? (
      <SalesOrderDetails
        key={order.number}
        group={group}
        order={order}
        back={() =>
          move(base)
        }
      />
    ) : (
      <div>
        <p>
          Sales order not found.
        </p>

        <button
          className="btn2"
          onClick={() =>
            move(base)
          }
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
      }}
    >
      <div className="between">
        <h1>Sales</h1>

        <small>Demo data</small>
      </div>

      {/* ===============================================
          TOP FOUR CARDS
      =============================================== */}

      <DemoStats
        cards={[
          {
            label: "Total Customers",

            value: demoSales.length,
          },
          {
            label: "Pending Quotations",

            value: 3,
          },
          {
            label: "Active Sales Order",

            value: orders.filter(
              (order) =>
                order.status === "Pending"
            ).length,
          },
          {
            label: "Sales Returns",

            value: 0,

            action: (
              <ComingSoon
                label="View Return"
              />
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

              setPage(1);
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
        change={(value) => {
          setFilters(value);

          setPage(1);
        }}
        statuses={
          tab === "pending"
            ? ["Pending"]
            : ["Pending", "Completed"]
        }
      />

      {/* ===============================================
          CUSTOMER WISE SALES TABLE
      =============================================== */}

      <div className="tablewrap box">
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
              ].map((label, index) => (
                <th key={index}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {visible.map(
              (group, index) => {
                const opened =
                  expanded === group.id;

                const pending =
                  group.orders.filter(
                    (order) =>
                      order.status === "Pending"
                  );

                return (
                  <Fragment key={group.id}>
                    <tr>
                      <td>
                        <button
                          aria-expanded={opened}
                          aria-label={
                            opened
                              ? "Collapse customer"
                              : "Expand customer"
                          }
                          onClick={() => {
                            setExpanded(
                              opened
                                ? ""
                                : group.id
                            );

                            setAllOrders(false);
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
                        {group.store}

                        <small>
                          {group.storeCode}
                        </small>
                      </td>

                      <td>
                        {group.customer}

                        <small>
                          {group.customerCode}

                          {" "}·{" "}

                          {group.gst}
                        </small>
                      </td>

                      <td>
                        {group.orders.length}
                      </td>

                      <td>
                        {money(
                          value(group.orders)
                        )}
                      </td>

                      <td>
                        {group.orders.filter(
                          (order) =>
                            order.status ===
                            "Completed"
                        ).length * 2}
                      </td>

                      <td>
                        {money(
                          value(pending)
                        )}
                      </td>

                      <td>
                        {pending.length ? (
                          <span className="state wait">
                            Action required
                          </span>
                        ) : (
                          <Tag
                            label="Completed"
                          />
                        )}
                      </td>
                    </tr>

                    {/* EXPANDED SALES ORDER LIST */}

                    {opened && (
                      <tr className="expanded">
                        <td colSpan={9}>
                          <div
                            style={{
                              padding:
                                "8px 0 8px 40px",

                              minWidth: 680,
                            }}
                          >
                            <GridTable
                              headers={[
                                "S no.",
                                "SO Number",
                                "Date",
                                "Value",
                                "Status",
                                "Actions",
                              ]}
                              rows={group.orders
                                .slice(
                                  0,
                                  allOrders
                                    ? group.orders.length
                                    : 2
                                )
                                .map((order, j) => [
                                  j + 1,

                                  <span
                                    className="row"
                                    key="number"
                                  >
                                    <FileText />

                                    {order.number}
                                  </span>,

                                  dateLabel(
                                    order.date
                                  ),

                                  money(
                                    order.amount
                                  ),

                                  <Tag
                                    key="status"
                                    label={order.status}
                                  />,

                                  <div
                                    key="actions"
                                    style={actionRow}
                                  >
                                    <button
                                      className="btn2 sm"
                                      onClick={() =>
                                        move(
                                          base +
                                            "/" +
                                            order.number
                                        )
                                      }
                                    >
                                      View Details
                                    </button>

                                    <button
                                      className="btn2 sm"
                                      aria-label={
                                        "Download " +
                                        order.number +
                                        " demo CSV"
                                      }
                                      onClick={() =>
                                        exportDocument(
                                          order.number,
                                          order.items
                                        )
                                      }
                                    >
                                      <Download />
                                    </button>
                                  </div>,
                                ])}
                            />

                            {group.orders.length > 2 && (
                              <div
                                className="row end"
                                style={{
                                  marginTop: 12,
                                }}
                              >
                                <button
                                  className="btn2 sm"
                                  onClick={() =>
                                    setAllOrders(
                                      !allOrders
                                    )
                                  }
                                >
                                  {allOrders
                                    ? "Show Less"
                                    : "View all SO"}

                                  <ArrowRight />
                                </button>
                              </div>
                            )}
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
                  colSpan={9}
                  className="empty"
                >
                  No sales records found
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
    </section>
  );
}