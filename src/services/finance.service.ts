import { z } from "zod";
import { protectedRequest } from "@/features/auth/session";
import { ApiError } from "@/lib/ims-http";
import { download } from "@/services/screen.service";

// =====================================================
// CONFIGURATION
// =====================================================

const BASE = "/sql/finance";

// =====================================================
// COMMON SCHEMAS
// =====================================================

const number = z.union([
  z.number(),

  z.string()
    .regex(/^\d+(\.\d+)?$/)
    .transform(Number),
]).pipe(
  z.number()
    .finite()
    .nonnegative()
    .max(Number.MAX_SAFE_INTEGER / 100)
);

const id = number.pipe(
  z.number().int().positive().max(2147483647)
);

const count = number.pipe(z.number().int());

const str = z.string().nullish();

const record = z.record(
  z.string(),
  z.unknown()
);

// =====================================================
// PAGINATION
// =====================================================

const pagination = z.object({
  page: id,
  limit: id,
  total: count,
  total_pages: count,
});

// =====================================================
// STORE SCHEMA
// =====================================================

const store = z.object({
  company_id: id,
  branch_id: id,
  store_name: z.string(),
  store_code: str,
});

// =====================================================
// INVOICE SCHEMA
// =====================================================

const invoice = z.object({
  invoice_id: id,
  invoice_no: z.string(),

  sales_order_id: id.nullish(),
  so_number: str,

  company_id: id,
  branch_id: id,
  client_id: id,

  customer_name: str,
  store_name: str,
  store_code: str,

  invoice_date: str,

  invoice_amount: number,
  received_amount: number,
  approved_amount: number,
  due_amount: number,

  payment_status: z.string(),
  requires_reconciliation: z.boolean(),
});

// =====================================================
// FINANCE DASHBOARD SCHEMA
// =====================================================

const dashboard = z.object({
  success: z.literal(true),

  role: z.literal("super_admin"),

  tab: z.enum([
    "all",
    "received",
    "pending",
    "settled",
  ]),

  filters: z.object({
    company_id: id,
    branch_id: id.nullish(),
  }),

  summary: z.object({
    total_invoice_amount: number,
    total_received: number,
    total_approved: number,
    due_receivable: number,
    pending_approval_amount: number,
    total_invoices: count,
  }),

  top_receivables: z.array(
    z.object({
      company_id: id,
      branch_id: id,
      client_id: id,

      customer_name: str,
      store_name: str,

      due_receivable: number,
    })
  ),

  stores: z.array(store),

  pagination,

  data: z.array(invoice),
});

// =====================================================
// SALES VOUCHER SCHEMA
// =====================================================

const voucher = z.object({
  id,

  company_id: id,
  branch_id: id,
  invoice_id: id,

  voucher_no: z.string(),
  voucher_date: str,
  invoice_no: str,

  payment_amount: number,
  payment_mode: str,

  status: z.string(),

  customer_name: str,
  store_name: str,
  bank_name: str,

  account_last4: str,

  transaction_reference: str,
  narration: str,

  can_download_pdf: z.boolean(),
});

const voucherList = z.object({
  success: z.literal(true),
  pagination,
  data: z.array(voucher),
});

// =====================================================
// BANK SCHEMA
// =====================================================

const bank = z.object({
  id: id.optional(),

  bank_name: z.string(),
  branch_name: str,
  ifsc_code: str,

  account_last4: str,

  company_id: id.nullish(),
  branch_id: id.nullish(),
});

const bankList = z.object({
  success: z.literal(true),
  data: z.array(bank),
});

// =====================================================
// EXPORT TYPES
// =====================================================

export type FinanceTab =
  | "all"
  | "received"
  | "pending"
  | "settled";

export type FinanceDashboard =
  z.infer<typeof dashboard>;

export type FinanceInvoice =
  z.infer<typeof invoice>;

export type FinanceVoucher =
  z.infer<typeof voucher>;

export type FinanceStore =
  z.infer<typeof store>;

export type FinanceFilters = {
  tab?: FinanceTab;
  branch_id?: string;
  search?: string;
  from?: string;
  to?: string;
  client_id?: string;
};

// =====================================================
// COMMON API PATH BUILDER
// =====================================================

function path(
  route: string,
  companyId: number,
  params: Record<
    string,
    string | number | undefined
  > = {}
) {
  const query = new URLSearchParams({
    company_id: String(id.parse(companyId)),
  });

  Object.entries(params).forEach(
    ([key, value]) => {
      if (
        value !== undefined &&
        String(value).trim()
      ) {
        query.set(key, String(value).trim());
      }
    }
  );

  return BASE + route + "?" + query;
}

// =====================================================
// FINANCE DASHBOARD API
// =====================================================

export function financePath(
  companyId: number,
  filters: FinanceFilters = {},
  page = 1,
  limit = 100
) {
  return path(
    "/admin/dashboard",
    companyId,
    { ...filters, page, limit }
  );
}

// =====================================================
// ALL VOUCHERS API
// =====================================================

export function vouchersPath(
  companyId: number,
  params: Record<
    string,
    string | number | undefined
  > = {}
) {
  return path("/vouchers", companyId, params);
}

// =====================================================
// INVOICE-WISE VOUCHERS API
// =====================================================

export function invoiceVouchersPath(
  r: FinanceInvoice
) {
  return path(
    "/invoices/" + r.invoice_id + "/vouchers",
    r.company_id,
    {
      branch_id: r.branch_id,
      limit: 100,
      page: 1,
    }
  );
}

// =====================================================
// INVOICE DETAILS API
// =====================================================

export function invoiceFormPath(
  r: FinanceInvoice
) {
  return path(
    "/invoices/" + r.invoice_id + "/voucher-form",
    r.company_id,
    {
      branch_id: r.branch_id,
    }
  );
}

// =====================================================
// VOUCHER DETAILS AND PDF API
// =====================================================

export function voucherPath(
  r: FinanceVoucher,
  pdf = false
) {
  return path(
    "/vouchers/" + r.id + (pdf ? "/pdf" : ""),
    r.company_id,
    {
      branch_id: r.branch_id,
      ...(pdf ? { download: 1 } : {}),
    }
  );
}

// =====================================================
// BANK LIST API
// =====================================================

export function banksPath(
  companyId: number,
  branchId: number
) {
  return path(
    "/banks",
    companyId,
    {
      branch_id: id.parse(branchId),
    }
  );
}

// =====================================================
// COMPANY AND STORE VALIDATION
// =====================================================

function scope(path: string) {
  const q = new URL(
    path,
    "https://ims.invalid"
  ).searchParams;

  return {
    company: id.parse(q.get("company_id")),

    branch: q.has("branch_id")
      ? id.parse(q.get("branch_id"))
      : null,
  };
}

function checkScope(
  path: string,
  row: {
    company_id: number;
    branch_id?: number | null;
  }
) {
  const s = scope(path);

  if (
    row.company_id !== s.company ||
    (
      s.branch !== null &&
      row.branch_id !== s.branch
    )
  ) {
    throw new ApiError(
      "Unexpected company or store response."
    );
  }
}

// =====================================================
// FETCH FINANCE DASHBOARD
// =====================================================

export async function getFinance(
  path: string,
  signal: AbortSignal
) {
  const result = dashboard.parse(
    await protectedRequest(path, { signal })
  );

  const q = new URL(
    path,
    "https://ims.invalid"
  ).searchParams;

  if (
    result.tab !== (q.get("tab") || "all") ||

    result.filters.company_id !==
      scope(path).company ||

    (result.filters.branch_id ?? null) !==
      scope(path).branch
  ) {
    throw new ApiError(
      "Unexpected finance filter response."
    );
  }

  result.stores.forEach((s) => {
    if (
      s.company_id !== scope(path).company
    ) {
      throw new ApiError(
        "Unexpected store response."
      );
    }
  });

  result.data.forEach((r) =>
    checkScope(path, r)
  );

  result.top_receivables.forEach((r) =>
    checkScope(path, r)
  );

  return result;
}

// =====================================================
// PAGINATION PATH
// =====================================================

function pagePath(
  path: string,
  page: number
) {
  const url = new URL(
    path,
    "https://ims.invalid"
  );

  url.searchParams.set(
    "page",
    String(page)
  );

  return url.pathname + url.search;
}

// =====================================================
// FETCH RECEIVABLES
// =====================================================

export async function getReceivables(
  path: string,
  signal: AbortSignal
) {
  const first = await getFinance(
    pagePath(path, 1),
    signal
  );

  const rows = [...first.data];

  const pages = first.pagination.total_pages;

  if (pages > 50) {
    throw new ApiError(
      "More than 5,000 invoices. Select a store or date range."
    );
  }

  for (let page = 2; page <= pages; page++) {
    signal.throwIfAborted();

    const next = await getFinance(
      pagePath(path, page),
      signal
    );

    if (
      next.pagination.page !== page ||
      next.pagination.total !==
        first.pagination.total
    ) {
      throw new ApiError(
        "Records changed. Please refresh."
      );
    }

    rows.push(...next.data);
  }

  if (
    new Set(rows.map(r => r.invoice_id)).size !==
      first.pagination.total ||

    rows.length !== first.pagination.total
  ) {
    throw new ApiError(
      "Invoice list changed. Please refresh."
    );
  }

  return {
    ...first,
    data: rows,
  };
}

// =====================================================
// FETCH VOUCHERS
// =====================================================

export async function getVouchers(
  path: string,
  signal: AbortSignal
) {
  const result = voucherList.parse(
    await protectedRequest(path, { signal })
  );

  const match =
    /\/invoices\/(\d+)\/vouchers\?/.exec(path);

  const status = new URL(
    path,
    "https://ims.invalid"
  ).searchParams.get("status");

  result.data.forEach((r) => {
    checkScope(path, r);

    if (status && r.status !== status) {
      throw new ApiError(
        "Unexpected voucher status."
      );
    }

    if (
      match &&
      r.invoice_id !== Number(match[1])
    ) {
      throw new ApiError(
        "Unexpected invoice response."
      );
    }
  });

  return result;
}

// =====================================================
// FETCH COMPLETE VOUCHER LIST
// =====================================================

export async function getAllVouchers(
  path: string,
  signal: AbortSignal
) {
  const first = await getVouchers(
    pagePath(path, 1),
    signal
  );

  const rows = [...first.data];

  if (first.pagination.total_pages > 50) {
    throw new ApiError(
      "Too many vouchers for this period."
    );
  }

  for (
    let p = 2;
    p <= first.pagination.total_pages;
    p++
  ) {
    signal.throwIfAborted();

    const next = await getVouchers(
      pagePath(path, p),
      signal
    );

    if (
      next.pagination.page !== p ||
      next.pagination.total !==
        first.pagination.total
    ) {
      throw new ApiError(
        "Voucher list changed. Refresh and retry."
      );
    }

    rows.push(...next.data);
  }

  if (
    rows.length !== first.pagination.total ||
    new Set(rows.map(v => v.id)).size !== rows.length
  ) {
    throw new ApiError(
      "Voucher list changed. Refresh and retry."
    );
  }

  return rows;
}

// =====================================================
// FETCH INVOICE DETAILS
// =====================================================

export async function getInvoiceForm(
  path: string,
  signal: AbortSignal
) {
  const result = z.object({
    success: z.literal(true),

    data: invoice.extend({
      invoice_items: z.array(record),
    }),
  }).parse(
    await protectedRequest(path, { signal })
  );

  checkScope(path, result.data);

  if (
    String(result.data.invoice_id) !==
    /\/invoices\/(\d+)\//.exec(path)?.[1]
  ) {
    throw new ApiError(
      "Unexpected invoice response."
    );
  }

  return result.data;
}

// =====================================================
// FETCH SINGLE VOUCHER
// =====================================================

export async function getVoucher(
  path: string,
  signal: AbortSignal
) {
  const { data } = z.object({
    success: z.literal(true),
    data: voucher,
  }).parse(
    await protectedRequest(path, { signal })
  );

  checkScope(path, data);

  if (
    String(data.id) !==
    /\/vouchers\/(\d+)\?/.exec(path)?.[1]
  ) {
    throw new ApiError(
      "Unexpected voucher response."
    );
  }

  return data;
}

// =====================================================
// FETCH BANK LIST
// =====================================================

export async function getBanks(
  path: string,
  signal: AbortSignal
) {
  const { data } = bankList.parse(
    await protectedRequest(path, { signal })
  );

  const s = scope(path);

  for (const b of data) {
    if (
      (
        b.company_id != null &&
        b.company_id !== s.company
      ) ||

      (
        b.branch_id != null &&
        b.branch_id !== s.branch
      )
    ) {
      throw new ApiError(
        "Unexpected bank scope."
      );
    }
  }

  return data;
}

// =====================================================
// DOWNLOAD VOUCHER PDF
// =====================================================

export async function downloadVoucher(
  r: FinanceVoucher
) {
  if (
    !r.can_download_pdf ||
    r.status !== "approved"
  ) {
    throw new ApiError(
      "PDF is not available."
    );
  }

  await download(
    voucherPath(r, true),
    r.voucher_no + ".pdf"
  );
}

// =====================================================
// CURRENCY FORMAT
// =====================================================

export const financeMoney = (
  n: number | null | undefined
) =>
  n == null
    ? "—"
    : n.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      });

// =====================================================
// DATE FORMAT
// =====================================================

export const financeDate = (
  d: string | null | undefined
) => {
  if (!d) return "—";

  const value = new Date(
    d.slice(0, 10) + "T00:00:00Z"
  );

  return Number.isNaN(value.valueOf())
    ? "—"
    : value.toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

// =====================================================
// SUM CURRENCY VALUES
// =====================================================

export const sumMoney = (nums: number[]) =>
  nums.reduce(
    (sum, n) => sum + Math.round(n * 100),
    0
  ) / 100;