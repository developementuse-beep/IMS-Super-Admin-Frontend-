import { z } from "zod";

const n = z.number().finite();

const text = z.string().nullish();

const amount = z
  .union([n, z.string().regex(/^-?\d+(\.\d+)?$/)])
  .nullish();

const company = z.object({
  id: n,
});

const store = z.object({
  branchId: n,
});

const pagination = z.object({
  page: n,
  limit: n,
  total: n,
  totalPages: n,
});

const scope = {
  company,
  store,
};

const envelope = <T extends z.ZodType>(data: T) =>
  z.object({
    success: z.literal(true),
    data,
  });

// =====================================================
// CHART SCHEMA
// =====================================================

export const chartSchema = z.object({
  inventoryManagement: z.object({
    period: z.string(),
    uom: text,
    availableUoms: z.array(z.string()),

    data: z.array(
      z.object({
        label: z.string(),
        stockIn: n,
        stockOut: n,
      }),
    ),
  }),

  stockStatus: z.object({
    data: z.array(
      z.object({
        label: z.string(),
        count: n,
        percentage: n,
      }),
    ),
  }),
});

export type ChartData = z.infer<typeof chartSchema>;

// =====================================================
// DASHBOARD SCHEMA — UPDATED
// =====================================================

export const dashboardSchema = envelope(
  chartSchema.extend({
    company,

    summary: z.object({
      totalStores: n,

      activeStores: n,

      // TOTAL COMPANY ITEMS — REALTIME

      totalItems: n.optional(),

      // TOTAL COMPANY QUANTITY — REALTIME

      totalQuantity: n.nullish(),

      // UNIT-WISE QUANTITY

      totalQuantityByUom: z
        .array(
          z.object({
            uom: z.string(),
            quantity: n,
          }),
        )
        .optional(),

      inventoryValue: amount,

      pendingRFQs: n,
    }),

    storeOverview: z.array(
      z.object({
        branchId: n,
        storeName: z.string(),
        stockQty: n,
        purchase: n,
        sale: n,
        stockIn: n,
        stockOut: n,
      }),
    ),

    recentActivities: z.array(
      z.object({
        title: z.string(),
        description: text,
        createdAt: text,
      }),
    ),
  }),
);

// =====================================================
// STORE OVERVIEW SCHEMA
// =====================================================

export const overviewSchema = envelope(
  chartSchema.extend({
    ...scope,

    summary: z.object({
      inventoryValue: amount,
    }),

    purchaseOverview: z.object({
      pendingRFQs: n,
      receivedOrders: n,
      purchaseReturns: n.nullish(),
    }),

    salesOverview: z.object({
      pendingSOs: n.nullish(),
      completedOrders: n,
      salesReturns: n.nullish(),
    }),
  }),
);

// =====================================================
// INVENTORY SCHEMA
// =====================================================

export const inventorySchema = envelope(
  z.object({
    ...scope,

    summary: z.object({
      totalSkus: n,
      totalStocks: amount,
      lowStock: n,
      outOfStock: n,
    }),

    filters: z.object({
      availableCategories: z.array(z.string()),
      availableUoms: z.array(z.string()),
    }),

    items: z.array(
      z.object({
        id: z.union([z.string(), n]),

        itemName: text,

        itemCode: text,

        // BATCH ID

        batchId: text,

        category: text,

        quantity: n,

        uom: text,

        hsnCode: text,

        grnNumber: text,

        pricePerPiece: amount,

        costing: amount,

        aging: n.nullish(),

        stockStatus: text,
      }),
    ),

    pagination,
  }),
);

// =====================================================
// RECORD ACTIONS
// =====================================================

const actions = z.object({
  canApprove: z.boolean().optional(),

  canReject: z.boolean().optional(),

  canViewInvoice: z.boolean().optional(),

  canDownload: z.boolean().optional(),

  canConvertToPurchase: z.boolean().optional(),

  canViewPurchase: z.boolean().optional(),
});

const order = z.object({
  id: z.string().uuid(),

  createdOn: text,

  items: n,

  totalQuantity: n.nullish(),

  totalQuantityDisplay: z.string(),

  supplierName: text,

  status: z.string(),

  approvalStatus: z.string(),

  actions,
});

// =====================================================
// RFQ SCHEMA
// =====================================================

export const rfqSchema = envelope(
  z.object({
    ...scope,

    summary: z.object({
      totalRFQs: n,
      approvedRFQs: n,
      pendingRFQs: n,
      rejectedRFQs: n,
    }),

    rfqs: z.array(
      order.extend({
        rfqNumber: z.string(),
      }),
    ),

    pagination,
  }),
);

// =====================================================
// GRN SCHEMA
// =====================================================

export const grnSchema = envelope(
  z.object({
    ...scope,

    summary: z.object({
      totalGRNs: n,
      approvedGRNs: n,
      pendingGRNs: n,
      rejectedGRNs: n,
    }),

    grns: z.array(
      order.extend({
        grnNumber: z.string(),

        rfqNumber: text,

        invoiceNumber: text,

        invoiceFile: z
          .object({
            fileName: text,
          })
          .nullish(),

        purchaseStatus: text,
      }),
    ),

    pagination,
  }),
);

// =====================================================
// PURCHASE INVOICE
// =====================================================

const invoice = z.object({
  invoiceId: z.string().uuid(),

  invoiceNumber: z.string(),

  invoiceDate: text,

  purchaseValue: amount,

  isLatest: z.boolean(),
});

// =====================================================
// PURCHASE SCHEMA
// =====================================================

export const purchaseSchema = envelope(
  z.object({
    ...scope,

    summary: z.object({
      totalSuppliers: n,

      totalInvoices: n,

      totalPurchaseValue: amount,

      purchaseReturns: n.nullish(),
    }),

    suppliers: z.array(
      z.object({
        supplierCode: z.string(),

        supplierName: z.string(),

        totalInvoices: n,

        totalPurchaseValue: amount,

        recentInvoiceDate: text,

        invoices: z.array(invoice),

        invoicePagination: pagination,
      }),
    ),

    pagination,
  }),
);

// =====================================================
// INVOICE DETAILS SCHEMA
// =====================================================

export const invoiceSchema = envelope(
  z.object({
    invoiceNumber: z.string(),

    invoiceDate: text,

    supplierName: text,

    supplierCode: text,

    rfqNumbers: z.array(z.string()),

    totalPurchaseValue: amount,

    totalTaxableAmount: amount,

    totalGstAmount: amount,

    items: z.array(
      z.object({
        category: text,

        itemName: text,

        productCode: text,

        hsnCode: text,

        quantity: amount,

        uom: text,

        value: amount,
      }),
    ),

    grns: z.array(
      z.object({
        id: z.string().uuid(),

        grnNumber: text,

        invoiceFile: z
          .object({
            fileName: text,
          })
          .nullish(),
      }),
    ),
  }),
);

// =====================================================
// SINGLE RECORD SCHEMA
// =====================================================

export const recordSchema = envelope(
  z.record(z.string(), z.unknown()),
);