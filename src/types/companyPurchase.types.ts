import { z } from "zod";

// =====================================================
// COMMON VALIDATION
// =====================================================

export const purchaseId = z.number().int().positive();

const count = z.number().int().nonnegative();

const uuid = z.string().uuid();

const optionalText = z.string().nullish();

const decimal = z.union([
  z.string().regex(/^-?\d+(\.\d+)?$/),
  z.number().finite(),
]);

const optionalDecimal = decimal.nullish();

// =====================================================
// PAGINATION
// =====================================================

const pagination = z.object({
  page: purchaseId,
  limit: purchaseId,
  total: count,
  totalPages: count,
});

// =====================================================
// PURCHASE INVOICE ITEMS
// =====================================================

const invoiceItem = z.object({
  grnId: uuid,
  grnNumber: optionalText,
  rfqItemId: optionalText,
  category: optionalText,
  itemName: optionalText,
  productCode: optionalText,
  modelNo: optionalText,
  hsnCode: optionalText,
  quantity: optionalDecimal,
  uom: optionalText,
  unitPrice: optionalDecimal,
  gstPercent: optionalDecimal,
  taxableAmount: optionalDecimal,
  gstAmount: optionalDecimal,
  value: optionalDecimal,
});

// =====================================================
// INVOICE SUMMARY
// =====================================================

const invoiceSummary = z.object({
  invoiceId: uuid,
  invoiceNumber: z.string(),
  invoiceDate: optionalText,
  purchaseValue: decimal,
  grnCount: count,
  isLatest: z.boolean(),
});

// =====================================================
// INVOICE DETAILS
// =====================================================

export const purchaseInvoiceSchema = z.object({
  invoiceId: uuid,
  invoiceNumber: z.string(),
  invoiceDate: optionalText,
  supplierCode: z.string(),
  supplierName: z.string(),
  supplierGstin: optionalText,
  branchId: purchaseId.optional(),
  storeName: optionalText,
  storeCode: optionalText,
  rfqNumber: optionalText,
  rfqNumbers: z.array(z.string()),
  totalTaxableAmount: decimal,
  totalGstAmount: decimal,
  totalPurchaseValue: decimal,

  items: z.array(invoiceItem),

  grns: z.array(
    z.object({
      id: uuid,
      grnNumber: z.string(),
      purchaseNumber: optionalText,
      rfqNumber: optionalText,

      invoiceFile: z
        .object({
          fileName: optionalText,
          mimeType: optionalText,
          size: z.number().nonnegative().nullish(),
          url: optionalText,
        })
        .nullish(),
    }),
  ),
});

// =====================================================
// SUPPLIER PURCHASE HISTORY
// =====================================================

const supplierSchema = z.object({
  branchId: purchaseId,
  storeName: z.string(),
  storeCode: z.string(),
  supplierCode: z.string(),
  supplierName: z.string(),
  totalInvoices: count,
  totalPurchaseValue: decimal,
  recentInvoiceDate: optionalText,

  invoices: z.array(invoiceSummary),

  latestInvoice: purchaseInvoiceSchema.nullable(),

  invoicePagination: pagination,
});

// =====================================================
// COMPANY PURCHASE RESPONSE
// =====================================================

export const companyPurchasesSchema = z.object({
  success: z.literal(true),

  data: z.object({
    company: z.object({
      id: purchaseId,
      name: z.string(),
      code: z.string(),
    }),

    summary: z.object({
      totalSuppliers: count,
      totalInvoices: count,
      totalPurchaseValue: decimal,
      purchaseReturns: count.nullable(),
      purchaseReturnsEnabled: z.boolean(),
    }),

    filters: z.object({
      stores: z.array(
        z.object({
          branchId: purchaseId,
          storeName: z.string(),
          storeCode: z.string(),
          status: z.string(),
        }),
      ),
    }),

    actions: z.object({
      canExport: z.boolean(),
    }),

    suppliers: z.array(supplierSchema),

    pagination,
  }),
});

// =====================================================
// TYPES
// =====================================================

export type CompanyPurchases =
  z.infer<typeof companyPurchasesSchema>["data"];

export type PurchaseSupplier =
  z.infer<typeof supplierSchema>;

export type PurchaseInvoice =
  z.infer<typeof purchaseInvoiceSchema>;

export type PurchaseFilters = {
  search: string;
  branchId: string;
  supplierCode: string;
  fromDate: string;
  toDate: string;
};

export type PurchaseParams = PurchaseFilters & {
  page: number;
  limit: number;
  invoicePage: number;
  invoiceLimit: number;
};