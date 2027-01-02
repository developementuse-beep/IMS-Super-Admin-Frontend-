"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { protectedRequest } from "@/features/auth/session";

import { ApiError } from "@/lib/ims-http";

import { download } from "@/services/screen.service";

// =====================================================
// API CONFIGURATION — UPDATED
// =====================================================

// EXISTING DOCUMENT ROUTES

const DOCUMENT_BASE = "/sql/v3/sales";

// NEW COMPANY SALES OVERVIEW ROUTE

const OVERVIEW = "/sql/v3/admin/overview";

// NEW SALES ORDER ROUTES

const ORDERS = OVERVIEW + "/orders";

// =====================================================
// COMMON TYPES
// =====================================================

export type CompanySalesTab =
  | "sales"
  | "pending";

export type CompanySalesFilters = {
  search: string;
  status: string;
  from: string;
  to: string;
};

export type ApiRecord = Record<string, unknown>;

// =====================================================
// VALIDATION SCHEMAS
// =====================================================

const record = z.record(
  z.string(),
  z.unknown(),
);

const num = z
  .union([
    z.number(),
    z.string().regex(/^-?\d+(\.\d+)?$/),
  ])
  .transform(Number)
  .pipe(z.number().finite());

const id = num.pipe(
  z.number().int().positive().max(2147483647),
);

const count = num.pipe(
  z.number().int().nonnegative(),
);

const text = z.string().nullish();

const pagination = z.object({
  page: id,
  limit: id,
  total: count,
  total_pages: count,
});

// =====================================================
// COMPANY SALES CUSTOMER GROUP
// =====================================================

const groupSchema = z.object({

  company_id: id.nullish(),

  branch_id: id,

  client_id: id,

  store_name: text,

  store_code: text,

  customer_name: text,

  customer_code: text,

  gst_number: text,

  total_so: count,

  total_order_value: num,

  total_invoice: count,

  total_invoiced_value: num,

  pending_value: num,

  action_required: z.boolean(),

  orders_url: text,

}).passthrough();

// =====================================================
// COMPANY SALES OVERVIEW RESPONSE
// =====================================================

const overviewSchema = z.object({

  success: z.literal(true),

  tab: z.enum([
    "sales",
    "pending",
  ]),

  currency: z.literal("INR").optional(),

  cards: z.object({

    total_customers: count,

    pending_quotations: count,

    active_sales_orders: count,

    sales_returns: count.nullable(),

  }),

  returns_available: z.boolean(),

  records: z.array(groupSchema),

  pagination,

});

// =====================================================
// EXPORTED TYPES
// =====================================================

export type SalesGroup =
  z.infer<typeof groupSchema>;

export type CompanySalesOverview =
  z.infer<typeof overviewSchema>;

export type Pagination =
  z.infer<typeof pagination>;

export type CompanyOrder = ApiRecord & {
  sales_order_id: number;
};

export type OrderRef = {
  id: number;
  branchId: number;
  clientId: number;
};

// =====================================================
// SALES ORDER DETAILS RESPONSE
// =====================================================

const detailsSchema = z.object({

  success: z.literal(true),

  overview: record,

  customer: record,

  store: record,

  order_details: record,

  quantity_summary: record,

  financial_summary: record.optional(),

  items: z.array(record),

  sales_order: record,

  packing_lists: z.array(record).default([]),

  delivery_challans: z.array(record).default([]),

  invoices: z.array(record).default([]),

  sections: record.optional(),

}).passthrough();

export type CompanyOrderDetails =
  z.infer<typeof detailsSchema>;

// =====================================================
// COMMON RESPONSE HELPERS
// =====================================================

export function asRecord(
  value: unknown,
): ApiRecord {

  return record.safeParse(value).data ?? {};

}

export function asRows(
  value: unknown,
): ApiRecord[] {

  return z.array(record).safeParse(value).data ?? [];

}

export function label(
  ...values: unknown[]
): string {

  for (const value of values) {

    if (
      typeof value === "number" &&
      Number.isFinite(value)
    ) {
      return String(value);
    }

    if (
      typeof value === "string" &&
      value.trim()
    ) {
      return value;
    }

  }

  return "—";

}

// =====================================================
// INR CURRENCY FORMAT
// =====================================================

export function money(value: unknown) {

  const parsed = num.safeParse(value);

  return parsed.success
    ? parsed.data.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
      })
    : "—";

}

// =====================================================
// INDIAN DATE FORMAT
// =====================================================

export function dateLabel(value: unknown) {

  if (
    typeof value !== "string" ||
    !value
  ) {
    return "—";
  }

  const date = new Date(

    /^\d{4}-\d{2}-\d{2}$/.test(value)

      ? value + "T00:00:00+05:30"

      : value

  );

  return Number.isNaN(date.getTime())

    ? "—"

    : date.toLocaleDateString("en-IN", {

        day: "2-digit",

        month: "short",

        year: "numeric",

        timeZone: "Asia/Kolkata",

      });

}

// =====================================================
// STATUS FORMATTER
// =====================================================

export function statusLabel(value: unknown) {

  return label(value)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) =>
      c.toUpperCase()
    );

}

// =====================================================
// ALLOWED SALES API PATHS — UPDATED
// =====================================================

function allowedSalesPath(path: string) {

  return (

    // EXISTING SALES DOCUMENT ROUTES

    path.startsWith(DOCUMENT_BASE + "/") ||

    // NEW COMPANY SALES OVERVIEW

    path === OVERVIEW ||

    // NEW CUSTOMER SALES ORDER LIST

    path === ORDERS ||

    // NEW SINGLE SALES ORDER DETAILS

    (
      path.startsWith(ORDERS + "/") &&

      /^[1-9]\d*$/.test(
        path.slice(ORDERS.length + 1)
      )
    )

  );

}

// =====================================================
// VALIDATE RETURNED SALES API LINKS — UPDATED
// =====================================================

export function salesLink(
  value: unknown,
): string | null {

  if (typeof value !== "string") {
    return null;
  }

  const originalPath =
    value.split("?")[0];

  if (
    !allowedSalesPath(originalPath) ||

    /[%\\]/.test(originalPath)
  ) {
    return null;
  }

  try {

    const url = new URL(
      value,
      "https://ims.invalid",
    );

    if (

      url.origin !== "https://ims.invalid" ||

      url.hash ||

      url.pathname !== originalPath ||

      !allowedSalesPath(url.pathname)

    ) {

      return null;

    }

    return url.pathname + url.search;

  } catch {

    return null;

  }

}

// =====================================================
// DOCUMENT ACTION URL
// =====================================================

export function docLink(
  row: ApiRecord,
  key: string,
) {

  return salesLink(

    key in row

      ? row[key]

      : asRecord(row.actions)[key]

  );

}

// =====================================================
// GROUP AND ORDER NAVIGATION
// =====================================================

export function groupKey(
  group: SalesGroup,
) {

  return (

    group.branch_id +

    ":" +

    group.client_id

  );

}

// =====================================================
// SALES ORDER ROUTE TOKEN
// =====================================================

export function orderToken(
  ref: OrderRef,
) {

  return [

    ref.id,

    ref.branchId,

    ref.clientId,

  ].join("~");

}

// =====================================================
// PARSE SALES ORDER ROUTE TOKEN
// =====================================================

export function parseOrderToken(
  token: string,
): OrderRef | null {

  const result = z
    .tuple([id, id, id])
    .safeParse(token.split("~"));

  return result.success

    ? {

        id: result.data[0],

        branchId: result.data[1],

        clientId: result.data[2],

      }

    : null;

}

// =====================================================
// COMMON SALES QUERY PARAMETERS
// =====================================================

function query(

  companyId: string,

  tab: CompanySalesTab,

  filters: CompanySalesFilters,

  page: number,

  limit: number,

) {

  const params = new URLSearchParams({

    company_id: String(
      id.parse(companyId)
    ),

    tab,

    page: String(
      id.parse(page)
    ),

    limit: String(
      id.parse(limit)
    ),

  });

  Object.entries(filters).forEach(

    ([key, value]) => {

      if (value.trim()) {

        params.set(

          key,

          value.trim(),

        );

      }

    },

  );

  return params;

}

// =====================================================
// COMPANY SALES OVERVIEW API PATH — UPDATED
// GET /sql/v3/admin/overview
// =====================================================

export function overviewPath(

  companyId: string,

  tab: CompanySalesTab,

  filters: CompanySalesFilters,

  page: number,

) {

  return (

    OVERVIEW +

    "?" +

    query(

      companyId,

      tab,

      filters,

      page,

      4,

    )

  );

}

// =====================================================
// CUSTOMER SALES ORDERS API PATH — UPDATED
// GET /sql/v3/admin/overview/orders
// =====================================================

export function ordersPath(

  companyId: string,

  group: SalesGroup,

  tab: CompanySalesTab,

  filters: CompanySalesFilters,

  page: number,

  limit: number,

) {

  const link = docLink(

    group,

    "orders_url",

  );

  // ALWAYS USE THE NEW CANONICAL ROUTE
  // EVEN IF BACKEND RETURNS OLD ORDERS URL

  const base =

    link?.split("?")[0] === ORDERS

      ? link.split("?")[0]

      : ORDERS;

  const params = query(

    companyId,

    tab,

    filters,

    page,

    limit,

  );

  params.set(

    "branch_id",

    String(group.branch_id),

  );

  params.set(

    "client_id",

    String(group.client_id),

  );

  return base + "?" + params;

}

// =====================================================
// SINGLE SALES ORDER DETAILS API PATH — UPDATED
// GET /sql/v3/admin/overview/orders/:id
// =====================================================

export function detailsPath(

  companyId: string,

  ref: OrderRef,

  returned?: string | null,

) {

  const expected =

    ORDERS +

    "/" +

    id.parse(ref.id);

  const link = salesLink(returned);

  // ALWAYS USE THE NEW SALES ORDER DETAILS ROUTE

  const base =

    link?.split("?")[0] === expected

      ? link.split("?")[0]

      : expected;

  return (

    base +

    "?" +

    new URLSearchParams({

      company_id: String(
        id.parse(companyId),
      ),

      branch_id: String(
        id.parse(ref.branchId),
      ),

      client_id: String(
        id.parse(ref.clientId),
      ),

    })

  );

}

// =====================================================
// RESPONSE SCOPE VALIDATION
// =====================================================

function scope(path: string) {

  return new URL(

    path,

    "https://ims.invalid",

  ).searchParams;

}

// =====================================================
// VERIFY COMPANY / STORE / CUSTOMER ID
// =====================================================

function verifyId(

  value: unknown,

  expected: string | null,

) {

  if (

    expected &&

    value != null &&

    id.safeParse(value).data !==
      Number(expected)

  ) {

    throw new ApiError(

      "Unexpected sales record scope.",

    );

  }

}

// =====================================================
// GET COMPANY SALES OVERVIEW
// =====================================================

export async function getCompanyOverview(

  path: string,

  signal: AbortSignal,

) {

  const result = overviewSchema.parse(

    await protectedRequest(path, {

      signal,

    })

  );

  const params = scope(path);

  // VALIDATE RESPONSE TAB

  if (
    result.tab !== params.get("tab")
  ) {

    throw new ApiError(

      "Unexpected sales tab.",

    );

  }

  // VALIDATE SELECTED COMPANY

  result.records.forEach((r) =>

    verifyId(

      r.company_id,

      params.get("company_id"),

    )

  );

  return result;

}

// =====================================================
// GET CUSTOMER SALES ORDERS
// =====================================================

export async function getCompanyOrders(

  path: string,

  signal: AbortSignal,

) {

  const result = z.object({

    success: z.literal(true),

    pagination,

    records: z.array(record).optional(),

    orders: z.array(record).optional(),

    data: z.array(record).optional(),

  }).passthrough().parse(

    await protectedRequest(path, {

      signal,

    })

  );

  // SUPPORT SALES ORDER RESPONSE FORMATS

  const raw =

    result.records ??

    result.orders ??

    result.data;

  if (!raw) {

    throw new ApiError(

      "Sales order list missing in API response.",

    );

  }

  const params = scope(path);

  // VALIDATE COMPANY

  verifyId(

    result.company_id,

    params.get("company_id"),

  );

  // VALIDATE STORE

  verifyId(

    result.branch_id,

    params.get("branch_id"),

  );

  // VALIDATE CUSTOMER

  verifyId(

    result.client_id,

    params.get("client_id"),

  );

  // FORMAT SALES ORDER RECORDS

  const records: CompanyOrder[] =

    raw.map((row) => {

      verifyId(

        row.company_id,

        params.get("company_id"),

      );

      verifyId(

        row.branch_id,

        params.get("branch_id"),

      );

      verifyId(

        row.client_id,

        params.get("client_id"),

      );

      return {

        ...row,

        sales_order_id: id.parse(

          row.sales_order_id ?? row.id,

        ),

      };

    });

  return {

    records,

    pagination: result.pagination,

  };

}

// =====================================================
// GET SINGLE SALES ORDER DETAILS
// =====================================================

export async function getCompanyOrderDetails(

  path: string,

  signal: AbortSignal,

) {

  const result = detailsSchema.parse(

    await protectedRequest(path, {

      signal,

    })

  );

  const params = scope(path);

  // VALIDATE SALES ORDER ID

  verifyId(

    result.overview.sales_order_id ??

      result.sales_order.id,

    new URL(

      path,

      "https://ims.invalid",

    ).pathname.split("/").pop() ?? null,

  );

  // VALIDATE COMPANY ID

  verifyId(

    result.store.company_id ??

      asRecord(result.company).id,

    params.get("company_id"),

  );

  // VALIDATE BRANCH ID

  verifyId(

    result.store.branch_id,

    params.get("branch_id"),

  );

  // VALIDATE CUSTOMER ID

  verifyId(

    result.customer.client_id ??

      result.customer.id,

    params.get("client_id"),

  );

  return result;

}

// =====================================================
// DOWNLOAD ACTUAL SALES PDF
// =====================================================

export async function downloadCompanyDocument(

  url: string,

  name: string,

) {

  const path = salesLink(url);

  if (!path) {

    throw new ApiError(

      "PDF is not available.",

    );

  }

  return download(

    path,

    name.replace(/\.pdf$/i, "") + ".pdf",

  );

}

// =====================================================
// VIEW SALES DOCUMENT
// PDF OR JSON RESPONSE
// =====================================================

export async function viewCompanyDocument(

  url: string,

  signal: AbortSignal,

) {

  const path = salesLink(url);

  if (!path) {

    throw new ApiError(

      "Document is not available.",

    );

  }

  const raw = await protectedRequest(

    path,

    {

      signal,

      responseType: "blob",

    },

  );

  // VALIDATE FILE RESPONSE

  if (

    !(raw instanceof Blob) ||

    !raw.size

  ) {

    throw new ApiError(

      "Empty document.",

    );

  }

  // PDF DOCUMENT RESPONSE

  if (

    (await raw.slice(0, 5).text()) === "%PDF-"

  ) {

    return {

      pdf: raw,

    } as const;

  }

  // JSON DOCUMENT RESPONSE

  const data = record.parse(

    JSON.parse(

      await raw.text(),

    )

  );

  if (data.success === false) {

    throw new ApiError(

      "Document unavailable.",

    );

  }

  return {

    data,

  } as const;

}

// =====================================================
// APPROVE AND REJECT SALES DOCUMENTS
// =====================================================

export async function reviewCompanyDocument(

  url: string,

  action: "approve" | "reject",

  reason = "",

) {

  const path = salesLink(url);

  // VALIDATE ACTION URL

  if (

    !path ||

    !path.split("?")[0].endsWith(

      "/" + action,

    )

  ) {

    throw new ApiError(

      "Approval action is not available.",

    );

  }

  // VALIDATE REJECTION REASON

  if (

    action === "reject" &&

    (

      !reason.trim() ||

      reason.trim().length > 500

    )

  ) {

    throw new ApiError(

      "Enter a valid rejection reason.",

    );

  }

  // APPROVE OR REJECT DOCUMENT

  return z.object({

    success: z.literal(true),

  }).passthrough().parse(

    await protectedRequest(

      path,

      {

        method: "PATCH",

        data:

          action === "reject"

            ? {
                reason: reason.trim(),
              }

            : {},

      },

    )

  );

}

// =====================================================
// COMMON CANCELLABLE API HOOK
// =====================================================

export function useSalesResource<T>(

  path: string | null,

  load: (

    path: string,

    signal: AbortSignal,

  ) => Promise<T>,

  revision = 0,

) {

  const key = path

    ? JSON.stringify([
        path,
        revision,
      ])

    : "";

  const [result, setResult] =

    useState<{

      key: string;

      data?: T;

      error?: string;

    }>();

  useEffect(() => {

    if (!path) return;

    const controller =
      new AbortController();

    load(

      path,

      controller.signal,

    )

      .then((data) => {

        if (!controller.signal.aborted) {

          setResult({

            key,

            data,

          });

        }

      })

      .catch((error) => {

        if (!controller.signal.aborted) {

          setResult({

            key,

            error:

              error instanceof z.ZodError

                ? "Unexpected Sales API response. Check the backend response."

                : error instanceof Error

                  ? error.message

                  : "Request failed.",

          });

        }

      });

    // CANCEL OLD REQUEST

    return () => controller.abort();

  }, [key, path, load]);

  const current =

    result?.key === key

      ? result

      : undefined;

  return {

    data: current?.data,

    error: current?.error,

    loading: !!path && !current,

  };

}