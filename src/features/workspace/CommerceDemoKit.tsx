"use client";

import {
  useState,
  type ReactNode,
} from "react";
import CardIcon from "@/components/workspace/CardIcon";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Users,
} from "lucide-react";

import {
  GridTable,
  Modal,
  SearchBox,
} from "@/components/workspace/AdminKit";

import {
  csv,
  money,
} from "./demoData";

import type {
  DemoItem,
} from "./commerceDemo";

// =====================================================
// FILTER TYPES
// =====================================================

export type Filters = {
  search: string;
  status: string;
  from: string;
  to: string;
};

export const emptyFilters: Filters = {
  search: "",
  status: "",
  from: "",
  to: "",
};

export const pageSize = 4;

// =====================================================
// FILTER LOGIC
// =====================================================

export function matches(
  filters: Filters,
  global: string,
  text: string,
  date: string,
  status = ""
) {
  const haystack = text.toLowerCase();

  return (
    [filters.search, global].every((q) =>
      haystack.includes(
        q.trim().toLowerCase()
      )
    ) &&
    (!filters.status ||
      status === filters.status) &&
    (!filters.from ||
      date >= filters.from) &&
    (!filters.to ||
      date <= filters.to)
  );
}

// =====================================================
// SEARCH AND FILTER BAR
// =====================================================

export function FilterBar({
  filters,
  change,
  statuses = [],
  children,
}: {
  filters: Filters;
  change: (filters: Filters) => void;
  statuses?: string[];
  children?: ReactNode;
}) {
  const [panel, setPanel] =
    useState<"filters" | "date" | "">("");

  return (
    <div
      style={{
        display: "grid",
        gap: 12,
      }}
    >
      <div className="between">
        <SearchBox
          value={filters.search}
          set={(search) =>
            change({
              ...filters,
              search,
            })
          }
          placeholder="Search by store code or store name"
        />

        <div
          className="row"
          style={{ gap: 10 }}
        >
          {!!statuses.length && (
            <button
              className="btn2"
              aria-expanded={
                panel === "filters"
              }
              onClick={() =>
                setPanel(
                  panel === "filters"
                    ? ""
                    : "filters"
                )
              }
            >
              <ListFilter />
              Filters
            </button>
          )}

          <button
            className="btn2"
            aria-expanded={
              panel === "date"
            }
            onClick={() =>
              setPanel(
                panel === "date"
                  ? ""
                  : "date"
              )
            }
          >
            <CalendarDays />
            Date
          </button>

          {children}
        </div>
      </div>

      {panel && (
        <div
          className="box row"
          style={{
            padding: 14,
            alignItems: "flex-end",
          }}
        >
          {panel === "filters" ? (
            <label>
              Status / Store

              <select
                value={filters.status}
                onChange={(e) =>
                  change({
                    ...filters,
                    status: e.target.value,
                  })
                }
              >
                <option value="">
                  All
                </option>

                {statuses.map((status) => (
                  <option key={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                From

                <input
                  type="date"
                  value={filters.from}
                  max={
                    filters.to || undefined
                  }
                  onChange={(e) =>
                    change({
                      ...filters,
                      from: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                To

                <input
                  type="date"
                  value={filters.to}
                  min={
                    filters.from || undefined
                  }
                  onChange={(e) =>
                    change({
                      ...filters,
                      to: e.target.value,
                    })
                  }
                />
              </label>
            </>
          )}

          <button
            className="btn2"
            onClick={() => {
              change(emptyFilters);
              setPanel("");
            }}
          >
            Clear
          </button>

          <button
            className="primary"
            onClick={() =>
              setPanel("")
            }
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================
// DASHBOARD CARDS
// =====================================================

export function DemoStats({
  cards,
}: {
  cards: {
    label: string;
    value: number | string;
    action?: ReactNode;
  }[];
}) {
  return (
    <div className="stats">
      {cards.map(
        ({ label, value, action }) => (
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

                {action}
              </div>
            </div>
          </section>
        )
      )}
    </div>
  );
}

// =====================================================
// PAGINATION
// =====================================================

export function DemoPages({
  page,
  total,
  change,
}: {
  page: number;
  total: number;
  change: (page: number) => void;
}) {
  const pages = Math.max(
    1,
    Math.ceil(total / pageSize)
  );

  return (
    <div className="between">
      <small>
        Showing{" "}

        {total
          ? (page - 1) * pageSize + 1
          : 0}

        –

        {Math.min(
          page * pageSize,
          total
        )}

        {" "}of {total} records
      </small>

      <div
        className="row"
        aria-label="Pagination"
        style={{
          gap: 8,
        }}
      >
        <button
          className="btn2 sm"
          disabled={page <= 1}
          aria-label="Previous page"
          onClick={() =>
            change(page - 1)
          }
        >
          <ChevronLeft />
        </button>

        {Array.from(
          { length: pages },
          (_, i) => i + 1
        ).map((number) => (
          <button
            key={number}
            className={
              page === number
                ? "primary"
                : "btn2"
            }
            aria-current={
              page === number
                ? "page"
                : undefined
            }
            onClick={() =>
              change(number)
            }
          >
            {number}
          </button>
        ))}

        <button
          className="btn2 sm"
          disabled={page >= pages}
          aria-label="Next page"
          onClick={() =>
            change(page + 1)
          }
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  );
}

// =====================================================
// ITEM DETAILS TABLE
// =====================================================

export function ItemTable({
  items,
}: {
  items: DemoItem[];
}) {
  return (
    <GridTable
      headers={[
        "#",
        "Category",
        "Item",
        "Product Code",
        "HSN Code",
        "Qty.",
        "Value",
      ]}
      rows={items.map(
        (item, index) => [
          index + 1,

          item.category,

          item.name,

          item.code,

          item.hsn,

          item.quantity,

          money(
            item.quantity * item.rate
          ),
        ]
      )}
    />
  );
}

// =====================================================
// DEMO DOCUMENT DOWNLOAD
// =====================================================

export function exportDocument(
  number: string,
  items: DemoItem[]
) {
  csv("DEMO-" + number, [
    [
      "Demo document",
      number,
    ],

    [
      "Category",
      "Item",
      "Code",
      "HSN",
      "Quantity",
      "Rate",
      "Value",
    ],

    ...items.map((item) => [
      item.category,
      item.name,
      item.code,
      item.hsn,
      item.quantity,
      item.rate,
      item.quantity * item.rate,
    ]),
  ]);
}

// =====================================================
// DOCUMENT DETAILS MODAL
// =====================================================

export function DocumentModal({
  number,
  items,
  close,
  children,
}: {
  number: string;
  items: DemoItem[];
  close: () => void;
  children?: ReactNode;
}) {
  return (
    <Modal
      title={number}
      close={close}
    >
      <small>
        Demo document · not an official invoice
      </small>

      {children}

      <ItemTable items={items} />

      <button
        className="primary"
        onClick={() =>
          exportDocument(
            number,
            items
          )
        }
      >
        Download demo CSV
      </button>
    </Modal>
  );
}

// =====================================================
// COMING SOON COMPONENT
// =====================================================

export function ComingSoon({
  label,
}: {
  label: string;
}) {
  const [open, setOpen] =
    useState(false);

  return (
    <>
      <button
        className="btn2 sm"
        onClick={() =>
          setOpen(true)
        }
      >
        {label}
      </button>

      {open && (
        <Modal
          title={label}
          close={() =>
            setOpen(false)
          }
        >
          <p>
            This action will be available
            after the API integration.
            No record has been created.
          </p>

          <button
            className="btn2"
            onClick={() =>
              setOpen(false)
            }
          >
            Close
          </button>
        </Modal>
      )}
    </>
  );
}

// =====================================================
// SINGLE LINE ACTION BUTTONS
// =====================================================

export const actionRow = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  flexWrap: "nowrap" as const,
};