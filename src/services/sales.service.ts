import { z } from "zod";
import { ApiError } from "@/lib/ims-http";
import { protectedRequest } from "@/features/auth/session";
import { download } from "@/services/screen.service";

// =====================================================
// SALES TABS
// =====================================================

export const salesTabs = [
  ["so", "Sales Order"],
  ["pl", "Packing List"],
  ["dc", "Delivery Challan"],
  ["invoice", "Invoice"],
  ["returns", "Sales Returns"],
] as const;

export type SalesTab = (typeof salesTabs)[number][0];

// =====================================================
// COMMON SCHEMAS
// =====================================================

const number = z
  .union([
    z.number(),
    z
      .string()
      .regex(/^-?\d+(\.\d+)?$/)
      .transform(Number),
  ])
  .pipe(z.number().finite());

const id = number.pipe(
  z.number().int().positive()
);

const text = z.string().nullish();

const record = z.record(
  z.string(),
  z.unknown()
);

// =====================================================
// ACTIONS SCHEMA
// =====================================================

const actions = z.object({
  details_url: text,
  view_url: text,
  pdf_url: text,
});

// =====================================================
// SALES RECORD SCHEMA
// =====================================================

export const salesRowSchema = z
  .object({
    id,

    number: text,

    so_number: text,

    sales_order_id: id.nullish(),

    packing_list_id: id.nullish(),

    branch_id: id,

    company: z.object({
      id,
    }),

    customer_name: text,

    created_at: text,

    status: z.string(),

    display_status: text,

    status_label: text,

    order_value: number.nullish(),

    amount: number.nullish(),

    quantity: number.nullish(),

    total_packages: number.nullish(),

    actions,
  })
  .passthrough();

export type SalesRow = z.infer<
  typeof salesRowSchema
>;

// =====================================================
// SALES DASHBOARD SCHEMA
// =====================================================

export const salesDashboardSchema = z.object({
  success: z.literal(true),

  tab: z.enum([
    "so",
    "pl",
    "dc",
    "invoice",
    "returns",
  ]),

  store: z.object({
    branch_id: id,
    company_id: id,
  }),

  cards: z.object({
    total_sales: number,

    total_sales_orders: number,

    pending_approvals: number,

    sales_returns: number.nullable(),

    returns_available: z.boolean(),
  }),

  pagination: z.object({
    total: number,

    page: id,

    limit: id,

    totalPages: number,

    hasNextPage: z.boolean(),

    hasPreviousPage: z.boolean(),
  }),

  data: z.array(salesRowSchema),
});

export type SalesDashboard = z.infer<
  typeof salesDashboardSchema
>;

// =====================================================
// SINGLE SALES ORDER DETAILS
// =====================================================

export const salesOrderSchema = z.object({
  success: z.literal(true),

  overview: z
    .object({
      sales_order_id: id,

      so_number: text,

      customer_name: text,
    })
    .passthrough(),

  company: z.object({
    id,
  }),

  store: z.object({
    branch_id: id,
  }),

  customer: record,

  order_details: record,

  quantity_summary: record,

  financial_summary: record,

  items: z.array(record),

  packing_lists: z.array(salesRowSchema),

  delivery_challans: z.array(salesRowSchema),

  invoices: z.array(salesRowSchema),
});

// =====================================================
// DOCUMENT SCHEMA
// =====================================================

export const salesDocumentSchema = record.refine(
  (value) => value.success !== false,
  "Document unavailable"
);

// =====================================================
// STORE SALES API PATH
// =====================================================

export function salesDashboardPath(
  companyId: number,
  branchId: number,
  tab: SalesTab,
  page: number,
  filters: {
    search: string;
    status: string;
    from_date: string;
    to_date: string;
  }
) {
  const params = new URLSearchParams({
    company_id: String(id.parse(companyId)),

    tab,

    page: String(id.parse(page)),

    limit: "10",
  });

  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) {
      params.set(key, value.trim());
    }
  }

  return (
    "sales/admin/stores/" +
    id.parse(branchId) +
    "/sales?" +
    params.toString()
  );
}

// =====================================================
// SALES ORDER DETAILS API
// =====================================================

export function salesOrderPath(
  companyId: number,
  branchId: number,
  orderId: number
) {
  return (
    "sales/admin/stores/" +
    id.parse(branchId) +
    "/sales/orders/" +
    id.parse(orderId) +
    "?company_id=" +
    id.parse(companyId)
  );
}

// =====================================================
// STORE VALIDATION
// =====================================================

export function inStore(
  row: SalesRow,
  companyId: number,
  branchId: number
) {
  return (
    row.company.id === companyId &&
    row.branch_id === branchId
  );
}

// =====================================================
// FETCH STORE SALES
// =====================================================

export async function getStoreSales(
  path: string,
  companyId: number,
  branchId: number,
  tab: SalesTab,
  signal: AbortSignal
): Promise<SalesDashboard> {
  const parsed = salesDashboardSchema.safeParse(
    await protectedRequest(path, {
      signal,
    })
  );

  if (!parsed.success) {
    throw new ApiError(
      "Unexpected sales API response."
    );
  }

  const result = parsed.data;

  if (
    result.tab !== tab ||
    result.store.company_id !== companyId ||
    result.store.branch_id !== branchId ||
    result.data.some(
      (row) => !inStore(row, companyId, branchId)
    )
  ) {
    throw new ApiError(
      "Unexpected company or store response."
    );
  }

  return result;
}

// =====================================================
// DOCUMENT API PATHS
// =====================================================

export function documentPath(
  tab: SalesTab,
  row: SalesRow,
  format: "json" | "pdf"
) {
  const available =
    format === "pdf"
      ? row.actions.pdf_url
      : row.actions.view_url;

  if (!available) return null;

  // INVOICE DOCUMENT

  if (tab === "invoice") {
    if (!row.sales_order_id) return null;

    return (
      "sales/sales-orders/" +
      row.sales_order_id +
      "/documents/invoices/" +
      row.id +
      "/" +
      format
    );
  }

  // DELIVERY CHALLAN DOCUMENT

  if (tab === "dc") {
    return row.packing_list_id
      ? "sales/dc/" +
          row.packing_list_id +
          "/" +
          format
      : null;
  }

  // SALES ORDER AND PACKING LIST

  if (tab === "so" || tab === "pl") {
    return (
      "sales/" +
      tab +
      "/" +
      row.id +
      "/" +
      format
    );
  }

  return null;
}

// =====================================================
// DOWNLOAD PDF
// =====================================================

export async function downloadSalesDocument(
  tab: SalesTab,
  row: SalesRow
) {
  const path = documentPath(
    tab,
    row,
    "pdf"
  );

  if (!path) {
    throw new ApiError(
      "PDF is not available."
    );
  }

  await download(
    path,
    (row.number || tab + "-" + row.id) + ".pdf"
  );
}