"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  ReceiptText,
  Landmark,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  Ellipsis,
} from "lucide-react";

import {
  GridTable,
  Modal,
  SearchBox,
  Tag,
} from "@/components/workspace/AdminKit";

import {
  financePath,
  vouchersPath,
  invoiceVouchersPath,
  invoiceFormPath,
  voucherPath,
  banksPath,

  getFinance,
  getReceivables,
  getVouchers,
  getAllVouchers,
  getInvoiceForm,
  getVoucher,
  getBanks,

  downloadVoucher,

  financeMoney as money,
  financeDate as date,
  sumMoney,

  type FinanceDashboard,
  type FinanceInvoice,
  type FinanceVoucher,
  type FinanceStore,
  type FinanceTab,
} from "@/services/finance.service";

// =====================================================
// TYPES
// =====================================================

type Route =
  | "finance"
  | "receivables"
  | "banks";

type Props = {
  companyId: number;
  view: Route;
  query: string;
  move: (path: string) => void;
};

type Loader<T> = (
  path: string,
  signal: AbortSignal
) => Promise<T>;

// =====================================================
// INLINE CSS
// =====================================================

const stack = {
  display: "grid",
  gap: 24,
};

const panel = {
  padding: 16,
  display: "grid",
  gap: 16,
};

const actions = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  flexWrap: "nowrap" as const,
};

// =====================================================
// COMMON HELPERS
// =====================================================

const title = (s?: string | null) =>
  s
    ? s.replaceAll("_", " ")
        .replace(/\b\w/g, c => c.toUpperCase())
    : "—";

const value = (v: unknown) =>
  typeof v === "string" ||
  typeof v === "number"
    ? String(v)
    : "—";

const errorText = (e: unknown) =>
  e instanceof Error &&
  e.name !== "ZodError"
    ? e.message
    : "Unexpected finance API response.";

// =====================================================
// COMMON API HOOK
// =====================================================

function useLoad<T>(
  path: string,
  loader: Loader<T>,
  version = 0
) {
  const key = path + "|" + version;

  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();

  useEffect(() => {
    if (!path) return;

    const controller = new AbortController();

    loader(path, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setResult({ key, data });
        }
      })
      .catch(e => {
        if (!controller.signal.aborted) {
          setResult({
            key,
            error: errorText(e),
          });
        }
      });

    return () => controller.abort();
  }, [key, path, loader]);

  return result?.key === key
    ? result
    : undefined;
}

// =====================================================
// LOADING AND ERROR
// =====================================================

function Loading({
  result,
}: {
  result?: { error?: string };
}) {
  return result?.error ? (
    <p role="alert">{result.error}</p>
  ) : !result ? (
    <p role="status">Loading…</p>
  ) : null;
}

// =====================================================
// FINANCE CARDS
// =====================================================

function FinanceCards({
  data,
}: {
  data?: FinanceDashboard;
}) {
  const s = data?.summary;

  const cards = [
    [
      "Total Received",
      s?.total_received,
      <ArrowDownLeft key="received" />,
      s?.pending_approval_amount
        ? "Includes unapproved vouchers: " +
          money(s.pending_approval_amount)
        : "",
    ],

    [
      "Total Paid",
      null,
      <ArrowUpRight key="paid" />,
      "API not available",
    ],

    [
      "Due Receivable",
      s?.due_receivable,
      <Wallet key="receivable" />,
      "",
    ],

    [
      "Due Payables",
      null,
      <ReceiptText key="payable" />,
      "API not available",
    ],
  ] as const;

  return (
    <div className="stats">
      {cards.map(([name, amount, icon, note]) => (
        <section
          key={name}
          className="stat box"
        >
          <i>{icon}</i>

          <div>
            <small>{name}</small>

            <strong>
              {money(amount)}
            </strong>

            {note && <small>{note}</small>}
          </div>
        </section>
      ))}
    </div>
  );
}

// =====================================================
// REFRESH BUTTON
// =====================================================

function Refresh({
  run,
}: {
  run: () => void;
}) {
  return (
    <button
      type="button"
      className="btn2"
      onClick={run}
    >
      <RefreshCw />
      Refresh
    </button>
  );
}

// =====================================================
// STORE FILTER
// =====================================================

function StorePicker({
  stores,
  branch,
  change,
  all = true,
}: {
  stores: FinanceStore[];
  branch: string;
  change: (v: string) => void;
  all?: boolean;
}) {
  return (
    <label>
      Store

      <select
        value={branch}
        onChange={e => change(e.target.value)}
      >
        {all && (
          <option value="">
            All Stores
          </option>
        )}

        {!all && !stores.length && (
          <option value="">
            No stores
          </option>
        )}

        {stores.map(s => (
          <option
            key={s.branch_id}
            value={s.branch_id}
          >
            {s.store_name}

            {s.store_code
              ? " (" + s.store_code + ")"
              : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

// =====================================================
// VOUCHER DOWNLOAD BUTTON
// =====================================================

function VoucherDownload({
  row,
}: {
  row: FinanceVoucher;
}) {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (
    !row.can_download_pdf ||
    row.status !== "approved"
  ) {
    return <small>Unavailable</small>;
  }

  return (
    <div>
      <button
        className="btn2"
        type="button"
        title="Download voucher PDF"
        aria-label={"Download " + row.voucher_no}
        disabled={busy}

        onClick={async () => {
          if (lock.current) return;

          lock.current = true;
          setBusy(true);
          setError("");

          try {
            await downloadVoucher(row);
          } catch (e) {
            setError(errorText(e));
          } finally {
            lock.current = false;
            setBusy(false);
          }
        }}
      >
        <Download />

        {busy ? "Downloading…" : ""}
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
// VOUCHER DETAILS MODAL
// =====================================================

function VoucherDetails({
  row,
  close,
}: {
  row: FinanceVoucher;
  close: () => void;
}) {
  const result = useLoad(
    voucherPath(row),
    getVoucher
  );

  const v = result?.data;

  return (
    <Modal
      title={row.voucher_no}
      close={close}
    >
      <Loading result={result} />

      {v && (
        <div style={stack}>
          <GridTable
            headers={["Field", "Value"]}

            rows={[
              ["Customer", v.customer_name || "—"],
              ["Store", v.store_name || "—"],
              ["Invoice", v.invoice_no || "—"],
              ["Date", date(v.voucher_date)],
              ["Voucher Amount", money(v.payment_amount)],
              ["Mode", title(v.payment_mode)],
              ["Bank", v.bank_name || "—"],

              [
                "Account",
                v.account_last4
                  ? "•••• " + v.account_last4
                  : "—",
              ],

              ["Reference", v.transaction_reference || "—"],

              [
                "Status",
                <Tag
                  key="status"
                  label={title(v.status)}
                />,
              ],

              ["Narration", v.narration || "—"],
            ]}
          />

          <VoucherDownload row={v} />
        </div>
      )}
    </Modal>
  );
}

// =====================================================
// INVOICE PAYMENT STATUS
// =====================================================

function paymentLabel(
  r: FinanceInvoice
) {
  if (r.requires_reconciliation) {
    return "Reconciliation required";
  }

  if (
    r.approved_amount >=
    r.invoice_amount
  ) {
    return "Completed";
  }

  if (r.due_amount === 0) {
    return "Pending approval";
  }

  return r.received_amount > 0
    ? "Partially received"
    : "Pending";
}

// =====================================================
// INVOICE DETAILS MODAL
// =====================================================

function InvoiceDetails({
  row,
  close,
}: {
  row: FinanceInvoice;
  close: () => void;
}) {
  const result = useLoad(
    invoiceFormPath(row),
    getInvoiceForm
  );

  const r = result?.data;

  return (
    <Modal
      title={row.invoice_no}
      close={close}
    >
      <Loading result={result} />

      {r && (
        <div style={stack}>
          <GridTable
            headers={["Field", "Value"]}

            rows={[
              ["Customer", r.customer_name || "—"],
              ["Store", r.store_name || "—"],
              ["Sales Order", r.so_number || "—"],
              ["Date", date(r.invoice_date)],
              ["Invoice Amount", money(r.invoice_amount)],
              ["Approved Receipts", money(r.approved_amount)],
              ["Recorded Receipts", money(r.received_amount)],
              ["Balance", money(r.due_amount)],
              ["Payment Status", paymentLabel(r)],
            ]}
          />

          <GridTable
            headers={[
              "Product",
              "Quantity",
              "Unit Price",
              "Subtotal",
            ]}

            rows={r.invoice_items.map(i => [
              value(i.product_name),
              value(i.quantity),
              value(i.unit_price),
              value(i.subtotal),
            ])}
          />
        </div>
      )}
    </Modal>
  );
}

// =====================================================
// INVOICE-WISE VOUCHER HISTORY
// =====================================================

function VoucherHistory({
  row,
  version,
  view,
}: {
  row: FinanceInvoice;
  version: number;
  view: (v: FinanceVoucher) => void;
}) {
  const result = useLoad(
    invoiceVouchersPath(row),
    getAllVouchers,
    version
  );

  return (
    <div style={{ padding: 8 }}>
      <Loading result={result} />

      {result?.data && (
        <GridTable
          headers={[
            "S no.",
            "Voucher No.",
            "Date",
            "Amount",
            "Status",
            "Actions",
          ]}

          rows={result.data.map((v, i) => [
            i + 1,

            <button
              key="num"
              style={{
                textDecoration: "underline",
              }}
              onClick={() => view(v)}
            >
              {v.voucher_no}
            </button>,

            date(v.voucher_date),

            money(v.payment_amount),

            <Tag
              key="status"
              label={title(v.status)}
            />,

            <VoucherDownload
              key="pdf"
              row={v}
            />,
          ])}
        />
      )}
    </div>
  );
}

// =====================================================
// EXPANDABLE INVOICE TABLE
// =====================================================

function InvoiceRows({
  rows,
  version,
  viewInvoice,
  viewVoucher,
}: {
  rows: FinanceInvoice[];
  version: number;
  viewInvoice: (r: FinanceInvoice) => void;
  viewVoucher: (r: FinanceVoucher) => void;
}) {
  const [open, setOpen] =
    useState<number[]>([]);

  return (
    <div
      className="tablewrap box"
      style={{ margin: 0 }}
    >
      <table>
        <thead>
          <tr>
            <th />
            <th>S no.</th>
            <th>Invoice Number</th>
            <th>Date</th>
            <th>Value</th>
            <th>Status</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((r, i) => {
            const expanded =
              open.includes(r.invoice_id);

            return (
              <Fragment key={r.invoice_id}>
                <tr>
                  <td>
                    <button
                      aria-label={
                        "Vouchers for " + r.invoice_no
                      }

                      aria-expanded={expanded}

                      onClick={() =>
                        setOpen(old =>
                          expanded
                            ? old.filter(
                                id => id !== r.invoice_id
                              )
                            : [...old, r.invoice_id]
                        )
                      }
                    >
                      {expanded
                        ? <ChevronDown />
                        : <ChevronRight />}
                    </button>
                  </td>

                  <td>{i + 1}</td>

                  <td>
                    <button
                      style={{
                        textDecoration: "underline",
                      }}
                      onClick={() => viewInvoice(r)}
                    >
                      {r.invoice_no}
                    </button>
                  </td>

                  <td>{date(r.invoice_date)}</td>
                  <td>{money(r.invoice_amount)}</td>

                  <td>
                    <Tag label={paymentLabel(r)} />
                  </td>
                </tr>

                {expanded && (
                  <tr>
                    <td colSpan={6}>
                      <VoucherHistory
                        row={r}
                        version={version}
                        view={viewVoucher}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// SALES ORDER-WISE RECEIVABLES
// =====================================================

function ReceivableTable({
  rows,
  version,
}: {
  rows: FinanceInvoice[];
  version: number;
}) {
  const [opened, setOpened] =
    useState<Record<string, boolean>>({});

  const [page, setPage] = useState(1);

  const [selectedInvoice, setInvoice] =
    useState<FinanceInvoice>();

  const [selectedVoucher, setVoucher] =
    useState<FinanceVoucher>();

  const groups = new Map<
    string,
    FinanceInvoice[]
  >();

  // GROUP INVOICES BY STORE, CUSTOMER AND SO ID

  for (const row of rows) {
    const key = [
      row.branch_id,
      row.client_id,

      row.sales_order_id ??
        "invoice-" + row.invoice_id,
    ].join(":");

    const group = groups.get(key);

    if (group) {
      group.push(row);
    } else {
      groups.set(key, [row]);
    }
  }

  const list = [...groups.entries()];

  const pages = Math.max(
    1,
    Math.ceil(list.length / 4)
  );

  const current = Math.min(page, pages);

  return (
    <div style={stack}>
      <div
        className="tablewrap box"
        style={{ overflowX: "auto" }}
      >
        <table style={{ minWidth: 870 }}>
          <thead>
            <tr>
              <th />
              <th>S no.</th>
              <th>Sales order</th>
              <th>Customer</th>
              <th>Store</th>
              <th>Total Invoices</th>
              <th>Total Invoice Amount</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {!list.length && (
              <tr>
                <td
                  colSpan={8}
                  className="empty"
                >
                  No receivables found
                </td>
              </tr>
            )}

            {list
              .slice(
                (current - 1) * 4,
                current * 4
              )
              .map(([key, group], i) => {
                const r = group[0];

                const expanded =
                  opened[key] ?? i === 0;

                const status = group.some(
                  v => v.requires_reconciliation
                )
                  ? "Reconciliation required"
                  : group.every(
                      v => v.approved_amount >=
                        v.invoice_amount
                    )
                    ? "Settled"
                    : "Pending";

                return (
                  <Fragment key={key}>
                    <tr>
                      <td>
                        <button
                          aria-label={
                            "Invoices for " +
                            (r.so_number || r.invoice_no)
                          }

                          aria-expanded={expanded}

                          onClick={() =>
                            setOpened(old => ({
                              ...old,
                              [key]: !expanded,
                            }))
                          }
                        >
                          {expanded
                            ? <ChevronDown />
                            : <ChevronRight />}
                        </button>
                      </td>

                      <td>
                        {(current - 1) * 4 + i + 1}
                      </td>

                      <td>{r.so_number || "—"}</td>
                      <td>{r.customer_name || "—"}</td>
                      <td>{r.store_name || "—"}</td>

                      <td>{group.length}</td>

                      <td>
                        {money(
                          sumMoney(
                            group.map(
                              v => v.invoice_amount
                            )
                          )
                        )}
                      </td>

                      <td>
                        <Tag label={status} />
                      </td>
                    </tr>

                    {expanded && (
                      <tr>
                        <td
                          colSpan={8}
                          style={{ padding: 16 }}
                        >
                          <InvoiceRows
                            rows={group}
                            version={version}
                            viewInvoice={setInvoice}
                            viewVoucher={setVoucher}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}

      <div className="between">
        <small>
          {list.length} sales-order groups
          (matching invoices)
        </small>

        <div style={actions}>
          <button
            className="btn2"
            disabled={current === 1}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </button>

          <small>
            Page {current} of {pages}
          </small>

          <button
            className="btn2"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </button>
        </div>
      </div>

      {selectedInvoice && (
        <InvoiceDetails
          row={selectedInvoice}
          close={() => setInvoice(undefined)}
        />
      )}

      {selectedVoucher && (
        <VoucherDetails
          row={selectedVoucher}
          close={() => setVoucher(undefined)}
        />
      )}
    </div>
  );
}

// =====================================================
// ADD BANK POPUP
// BANK CREATION API PENDING
// =====================================================

function AddBank({
  stores,
  close,
  move,
}: {
  stores: FinanceStore[];
  close: () => void;
  move: () => void;
}) {
  return (
    <Modal
      title="Add Bank"
      icon={<Landmark />}
      close={close}
    >
      <div
        style={{
          display: "grid",
          gap: 16,
          marginTop: 20,
        }}
      >
        <p role="status">
          Bank creation API is not available yet.
          Bank details cannot be saved.
        </p>

        <fieldset
          disabled

          style={{
            border: 0,
            display: "grid",
            gap: 16,
            padding: 0,
          }}
        >
          <label>
            Store

            <select defaultValue="">
              <option value="">
                Select store
              </option>

              {stores.map(s => (
                <option
                  key={s.branch_id}
                  value={s.branch_id}
                >
                  {s.store_name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Bank

            <input
              placeholder="Select your bank"
            />
          </label>

          <label>
            Branch Name

            <input
              placeholder="Type here"
            />
          </label>

          <label>
            Account Number

            <input
              placeholder="Type here"
              inputMode="numeric"
              autoComplete="off"
            />
          </label>

          <label>
            IFSC code

            <input
              placeholder="Type here"
            />
          </label>
        </fieldset>

        <button
          className="btn2"
          onClick={move}
        >
          View All Banks
        </button>

        <footer className="between">
          <button
            className="btn2"
            onClick={close}
          >
            Cancel
          </button>

          <button
            className="primary"
            disabled
          >
            Save Bank
          </button>
        </footer>
      </div>
    </Modal>
  );
}

// =====================================================
// SCREEN 2 — RECEIVABLES
// =====================================================

function Receivables({
  companyId,
  query,
  move,
  version,
  refresh,
}: Props & {
  version: number;
  refresh: () => void;
}) {
  const [tab, setTab] =
    useState<FinanceTab>("all");

  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [add, setAdd] = useState(false);
  const [filters, setFilters] = useState(false);
  const [dates, setDates] = useState(false);

  const validDates =
    !from || !to || from <= to;

  const path = validDates
    ? financePath(companyId, {
        tab,
        branch_id: branch,
        search: search.trim() || query.trim(),
        from,
        to,
      })
    : "";

  const result = useLoad(
    path,
    getReceivables,
    version
  );

  const base = useLoad(
    financePath(companyId, {}, 1, 1),
    getFinance,
    version
  );

  const stores = base?.data?.stores ?? [];

  return (
    <div style={stack}>
      {/* PAGE HEADER */}

      <div
        className="between"
        style={{ flexWrap: "wrap" }}
      >
        <h1>Receivables</h1>

        <div style={actions}>
          <button
            className="btn2"
            onClick={() =>
              move(companyId + "/banks")
            }
          >
            <Landmark />
            All Banks
          </button>

          <button
            className="primary"
            onClick={() => setAdd(true)}
          >
            <Plus />
            Add Bank
          </button>
        </div>
      </div>

      <FinanceCards data={base?.data} />

      <Loading result={base} />

      {/* RECEIVABLE TABS */}

      <div
        style={{
          display: "flex",
          gap: 8,
          borderBottom: "1px solid var(--line)",
        }}
      >
        {(["all", "received", "pending"] as const)
          .map(t => (
            <button
              key={t}

              aria-pressed={tab === t}

              style={{
                padding: "12px 30px",

                borderBottom: tab === t
                  ? "2px solid var(--blue)"
                  : "2px solid transparent",

                color: tab === t
                  ? "var(--ink)"
                  : "var(--muted)",
              }}

              onClick={() => setTab(t)}
            >
              {title(t)}
            </button>
          ))}
      </div>

      {/* FILTER BAR */}

      <div
        className="between"
        style={{ flexWrap: "wrap" }}
      >
        <h2>Recent Transactions</h2>

        <div
          className="row"
          style={{ flexWrap: "wrap" }}
        >
          <SearchBox
            value={search}
            set={setSearch}
            placeholder="Search store, invoice or customer"
          />

          <button
            className="btn2"
            aria-expanded={filters}
            onClick={() => setFilters(v => !v)}
          >
            Filters
          </button>

          <button
            className="btn2"
            aria-expanded={dates}
            onClick={() => setDates(v => !v)}
          >
            Date
          </button>

          <Refresh run={refresh} />
        </div>
      </div>

      {filters && (
        <div className="row">
          <StorePicker
            stores={stores}
            branch={branch}
            change={setBranch}
          />

          <button
            className="btn2"
            onClick={() => {
              setBranch("");
              setSearch("");
              setFrom("");
              setTo("");
              setTab("all");
            }}
          >
            Reset filters
          </button>
        </div>
      )}

      {dates && (
        <div className="row">
          <label>
            From

            <input
              type="date"
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </label>

          <label>
            To

            <input
              type="date"
              value={to}
              onChange={e => setTo(e.target.value)}
            />
          </label>
        </div>
      )}

      {!validDates ? (
        <p role="alert">
          From date must not be after To date.
        </p>
      ) : (
        <Loading result={result} />
      )}

      {/* RECEIVABLES TABLE */}

      {result?.data && (
        <ReceivableTable
          key={path}
          rows={result.data.data}
          version={version}
        />
      )}

      {add && (
        <AddBank
          stores={stores}

          close={() => setAdd(false)}

          move={() =>
            move(companyId + "/banks")
          }
        />
      )}
    </div>
  );
}

// =====================================================
// CASH-FLOW DATE PERIODS — IST
// =====================================================

function periods(monthly: boolean) {
  const today = new Date(
    Date.now() + 330 * 60_000
  );

  const end = today.toISOString().slice(0, 10);

  const iso = (d: Date) =>
    d.toISOString().slice(0, 10);

  const day = (offset: number) => {
    const d = new Date(today);

    d.setUTCDate(
      d.getUTCDate() + offset
    );

    return iso(d);
  };

  return Array.from(
    { length: monthly ? 6 : 4 },
    (_, i) => {
      if (!monthly) {
        return {
          label: "Week " + (i + 1),
          from: day(-27 + i * 7),
          to: day(-21 + i * 7),
        };
      }

      const d = new Date(
        Date.UTC(
          today.getUTCFullYear(),
          today.getUTCMonth() - 5 + i,
          1
        )
      );

      const last = new Date(
        Date.UTC(
          d.getUTCFullYear(),
          d.getUTCMonth() + 1,
          0
        )
      );

      return {
        label: d.toLocaleString("en-GB", {
          month: "short",
          timeZone: "UTC",
        }),

        from: iso(d),

        to: i === 5
          ? end
          : iso(last),
      };
    }
  );
}

// =====================================================
// LIVE CASH-FLOW CHART
// =====================================================

function CashFlow({
  companyId,
  version,
}: {
  companyId: number;
  version: number;
}) {
  const [monthly, setMonthly] =
    useState(false);

  const buckets = periods(monthly);

  const result = useLoad(
    vouchersPath(companyId, {
      status: "approved",
      from: buckets[0].from,
      to: buckets[buckets.length - 1].to,
      limit: 100,
      page: 1,
    }),

    getAllVouchers,
    version
  );

  const bars = buckets.map(b => ({
    ...b,

    amount: sumMoney(
      (result?.data ?? [])
        .filter(v =>
          v.voucher_date &&
          v.voucher_date.slice(0, 10) >= b.from &&
          v.voucher_date.slice(0, 10) <= b.to
        )
        .map(v => v.payment_amount)
    ),
  }));

  const highest = Math.max(
    0,
    ...bars.map(b => b.amount)
  );

  const step = highest
    ? Math.ceil(
        highest / 5 /
        Math.pow(
          10,
          Math.floor(Math.log10(highest / 5))
        )
      ) *
      Math.pow(
        10,
        Math.floor(Math.log10(highest / 5))
      )
    : 1;

  const max = step * 5;

  return (
    <section
      className="box"
      style={panel}
    >
      <div className="between">
        <h2>Cash-flow Analysis</h2>

        <select
          style={{ width: "auto" }}
          aria-label="Cash flow period"

          value={monthly ? "monthly" : "weekly"}

          onChange={e =>
            setMonthly(e.target.value === "monthly")
          }
        >
          <option value="weekly">
            Weekly
          </option>

          <option value="monthly">
            Monthly
          </option>
        </select>
      </div>

      <div className="tabs">
        <button
          className="primary"
          aria-pressed="true"
        >
          Received
        </button>

        <button
          disabled
          title="Payables API not available"
        >
          Paid
        </button>
      </div>

      <small>
        Approved incoming vouchers ·{" "}
        {date(buckets[0].from)} –{" "}
        {date(buckets[buckets.length - 1].to)}
      </small>

      <Loading result={result} />

      {result?.data && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto minmax(0,1fr)",
              gap: 12,
            }}
          >
            {/* Y AXIS */}

            <div
              style={{
                height: 230,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              {[5, 4, 3, 2, 1, 0].map(n => (
                <small key={n}>
                  {Number(
                    (n * step).toFixed(2)
                  ).toLocaleString("en-IN")}
                </small>
              ))}
            </div>

            {/* GRAPH */}

            <div
              style={{
                display: "flex",
                alignItems: "end",
                gap: 12,
                height: 230,

                borderBottom:
                  "1px solid var(--line)",
              }}
            >
              {bars.map((b, i) => (
                <div
                  key={b.from}

                  style={{
                    flex: 1,
                    height: "100%",
                    display: "flex",
                    alignItems: "end",
                    justifyContent: "center",
                  }}
                >
                  <div
                    role="img"

                    aria-label={
                      b.label + ": " + money(b.amount)
                    }

                    title={
                      date(b.from) + " – " +
                      date(b.to) + ": " +
                      money(b.amount)
                    }

                    style={{
                      position: "relative",

                      width: "min(100%, 50px)",

                      borderRadius: "10px 10px 0 0",

                      height:
                        (b.amount / max * 100) + "%",

                      background:
                        b.amount > 0 &&
                        b.amount === highest
                          ? "var(--accent)"
                          : "var(--soft)",

                      minHeight:
                        b.amount > 0 ? 2 : 0,
                    }}
                  >
                    <small
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: -19,
                        transform: "translateX(-50%)",
                        whiteSpace: "nowrap",
                        fontSize: 10,
                      }}
                    >
                      {b.amount > 0 &&
                        b.amount === highest &&
                        bars.findIndex(
                          x => x.amount === highest
                        ) === i
                          ? money(b.amount)
                          : ""}
                    </small>

                    <small
                      style={{
                        position: "absolute",
                        bottom: -24,
                        left: "50%",
                        transform: "translateX(-50%)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {bars[i].label}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ height: 24 }} />

          {highest === 0 && (
            <small>
              No approved receipts in this period.
            </small>
          )}
        </>
      )}
    </section>
  );
}

// =====================================================
// SCREEN 1 — FINANCE DASHBOARD
// =====================================================

function Dashboard({
  companyId,
  move,
  version,
  refresh,
}: Props & {
  version: number;
  refresh: () => void;
}) {
  const result = useLoad(
    financePath(companyId, {}, 1, 1),
    getFinance,
    version
  );

  const recent = useLoad(
    vouchersPath(companyId, {
      page: 1,
      limit: 5,
      status: "approved",
    }),

    getVouchers,
    version
  );

  const [selected, setSelected] =
    useState<FinanceVoucher>();

  return (
    <div style={stack}>
      {/* HEADER */}

      <div className="between">
        <h1>Finance</h1>

        <Refresh run={refresh} />
      </div>

      {/* FOUR CARDS */}

      <FinanceCards data={result?.data} />

      <Loading result={result} />

      {/* CASH FLOW AND CUSTOMER SUMMARY */}

      <div
        style={{
          display: "grid",

          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 390px), 1fr))",

          gap: 24,
        }}
      >
        <CashFlow
          companyId={companyId}
          version={version}
        />

        <div
          style={{
            display: "grid",
            gap: 24,
          }}
        >
          {/* TOP RECEIVABLES */}

          <section
            className="box"
            style={panel}
          >
            <div className="between">
              <h2>
                Top Receivables (Customers)
              </h2>

              <button
                className="btn2"

                onClick={() =>
                  move(companyId + "/receivables")
                }
              >
                View all
                <ChevronRight />
              </button>
            </div>

            {result?.data?.top_receivables.map(r => (
              <div
                className="between"

                key={
                  r.branch_id + ":" + r.client_id
                }

                style={{
                  borderBottom:
                    "1px solid var(--line)",

                  paddingBottom: 10,
                }}
              >
                <div>
                  {r.customer_name || "—"}

                  <small>
                    {r.store_name}
                  </small>
                </div>

                <strong>
                  {money(r.due_receivable)}
                </strong>
              </div>
            ))}

            {result?.data &&
              !result.data.top_receivables.length && (
                <small>
                  No outstanding receivables.
                </small>
              )}
          </section>

          {/* TOP PAYABLES */}

          <section
            className="box"
            style={panel}
          >
            <h2>
              Top Payables (Suppliers)
            </h2>

            <small>
              Purchase finance API not available.
            </small>
          </section>
        </div>
      </div>

      {/* RECENT TRANSACTIONS */}

      <h2>Recent Transactions</h2>

      <Loading result={recent} />

      {recent?.data && (
        <GridTable
          headers={[
            "S no.",
            "Date",
            "Type",
            "Reference no.",
            "Party",
            "Store",
            "Amount",
            "Mode",
            "Status",
          ]}

          rows={recent.data.data.map((v, i) => [
            i + 1,

            date(v.voucher_date),

            <Tag
              key="type"
              label="Received"
            />,

            <button
              key="ref"

              style={{
                textDecoration: "underline",
              }}

              onClick={() => setSelected(v)}
            >
              {v.voucher_no}
            </button>,

            v.customer_name || "—",

            v.store_name || "—",

            money(v.payment_amount),

            title(v.payment_mode),

            <Tag
              key="status"
              label="Completed"
            />,
          ])}
        />
      )}

      {selected && (
        <VoucherDetails
          row={selected}
          close={() => setSelected(undefined)}
        />
      )}
    </div>
  );
}

// =====================================================
// BANK TABLE AND DETAILS
// =====================================================

function BankRows({
  companyId,
  branch,
  search,
  version,
}: {
  companyId: number;
  branch: number;
  search: string;
  version: number;
}) {
  const result = useLoad(
    banksPath(companyId, branch),
    getBanks,
    version
  );

  type Bank =
    Awaited<ReturnType<typeof getBanks>>[number];

  const [selected, setSelected] =
    useState<Bank>();

  const rows = result?.data?.filter(b =>
    [
      b.bank_name,
      b.branch_name,
      b.ifsc_code,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  return (
    <>
      <Loading result={result} />

      {rows && (
        <GridTable
          headers={[
            "S no.",
            "Bank Name",
            "Branch",
            "IFSC Code",
            "Actions",
          ]}

          rows={rows.map((b, i) => [
            i + 1,

            b.bank_name,

            b.branch_name || "—",

            b.ifsc_code || "—",

            <button
              key="view"
              className="btn2"
              title="Bank details"
              aria-label={"View " + b.bank_name}
              onClick={() => setSelected(b)}
            >
              <Ellipsis />
            </button>,
          ])}
        />
      )}

      {selected && (
        <Modal
          title="Bank Details"
          close={() => setSelected(undefined)}
        >
          <GridTable
            headers={["Field", "Value"]}

            rows={[
              ["Bank", selected.bank_name],

              [
                "Branch",
                selected.branch_name || "—",
              ],

              [
                "IFSC",
                selected.ifsc_code || "—",
              ],

              [
                "Account",
                selected.account_last4
                  ? "•••• " + selected.account_last4
                  : "—",
              ],
            ]}
          />
        </Modal>
      )}
    </>
  );
}

// =====================================================
// SCREEN 4 — ALL BANKS
// =====================================================

function AllBanks({
  companyId,
  query,
  move,
  version,
  refresh,
}: Props & {
  version: number;
  refresh: () => void;
}) {
  const result = useLoad(
    financePath(companyId, {}, 1, 1),
    getFinance,
    version
  );

  const stores = result?.data?.stores ?? [];

  const [branch, setBranch] = useState("");
  const [search, setSearch] = useState("");
  const [add, setAdd] = useState(false);

  const selected = stores.find(
    s => String(s.branch_id) === branch
  ) ?? stores[0];

  return (
    <div style={stack}>
      <div
        className="between"
        style={{ flexWrap: "wrap" }}
      >
        <h1>All Banks</h1>

        <div style={actions}>
          <button
            className="btn2"

            onClick={() =>
              move(companyId + "/receivables")
            }
          >
            Receivables
          </button>

          <button
            className="primary"
            onClick={() => setAdd(true)}
          >
            <Plus />
            Add Bank
          </button>
        </div>
      </div>

      {/* SEARCH AND STORE FILTER */}

      <div
        className="row"
        style={{ flexWrap: "wrap" }}
      >
        <SearchBox
          value={search}
          set={setSearch}
          placeholder="Search bank, branch or IFSC"
        />

        <StorePicker
          stores={stores}

          branch={
            selected
              ? String(selected.branch_id)
              : ""
          }

          change={setBranch}
          all={false}
        />

        <Refresh run={refresh} />
      </div>

      <Loading result={result} />

      {/* BANK LIST */}

      {selected ? (
        <BankRows
          key={selected.branch_id}

          companyId={companyId}
          branch={selected.branch_id}

          search={search.trim() || query}

          version={version}
        />
      ) : result?.data && (
        <p>No active stores found.</p>
      )}

      {add && (
        <AddBank
          stores={stores}
          close={() => setAdd(false)}
          move={() => setAdd(false)}
        />
      )}
    </div>
  );
}

// =====================================================
// MAIN FINANCE COMPONENT
// =====================================================

export default function CompanyFinance(
  props: Props
) {
  const [version, setVersion] = useState(0);

  const shared = {
    ...props,
    version,
    refresh: () => setVersion(v => v + 1),
  };

  const screens: Record<Route, ReactNode> = {
    finance: <Dashboard {...shared} />,

    receivables: <Receivables {...shared} />,

    banks: <AllBanks {...shared} />,
  };

  return screens[props.view];
}