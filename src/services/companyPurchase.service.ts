import { z } from "zod";

import {
  protectedRequest,
} from "@/features/auth/session";

import {
  download,
  invoicePath,
} from "@/services/screen.service";

import {
  companyPurchasesSchema,
  purchaseInvoiceSchema,
  purchaseId,
  type PurchaseFilters,
  type PurchaseParams,
} from "@/types/companyPurchase.types";

// =====================================================
// COMPANY PURCHASE API PATH
// =====================================================

function root(companyId: number) {
  return (
    "/sql/v3/companies/" +
    purchaseId.parse(companyId) +
    "/purchases"
  );
}

// =====================================================
// QUERY PARAMETERS
// =====================================================

function query(
  params: PurchaseFilters | PurchaseParams,
) {
  const qs = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== "") {
      qs.set(key, String(value));
    }
  }

  const str = qs.toString();

  return str ? "?" + str : "";
}

// =====================================================
// GET COMPANY PURCHASE HISTORY
// =====================================================

export async function getCompanyPurchases(
  companyId: number,
  params: PurchaseParams,
  signal?: AbortSignal,
) {
  const { data } = companyPurchasesSchema.parse(
    await protectedRequest(
      root(companyId) + query(params),
      { signal },
    ),
  );

  const branches = new Set(
    data.filters.stores.map((s) => s.branchId),
  );

  if (
    data.company.id !== companyId ||
    data.pagination.page !== params.page ||

    data.suppliers.some(
      (s) =>
        !branches.has(s.branchId) ||

        (
          params.branchId &&
          String(s.branchId) !== params.branchId
        ) ||

        (
          params.supplierCode &&
          s.supplierCode !==
            params.supplierCode.trim().toUpperCase()
        ) ||

        s.invoicePagination.page !==
          params.invoicePage ||

        (
          s.latestInvoice &&
          (
            s.latestInvoice.supplierCode !==
              s.supplierCode ||

            (
              s.latestInvoice.branchId !== undefined &&
              s.latestInvoice.branchId !== s.branchId
            ) ||

            !s.invoices.some(
              (i) =>
                i.invoiceId ===
                s.latestInvoice?.invoiceId,
            )
          )
        ),
    )
  ) {
    throw new Error("Unexpected purchase response.");
  }

  return data;
}

// =====================================================
// GET PARTICULAR PURCHASE INVOICE
// =====================================================

export async function getCompanyPurchaseInvoice(
  companyId: number,
  branchId: number,
  supplierCode: string,
  invoiceId: string,
  signal?: AbortSignal,
) {
  const { data } = z
    .object({
      success: z.literal(true),
      data: purchaseInvoiceSchema,
    })
    .parse(
      await protectedRequest(
        invoicePath(
          companyId,
          branchId,
          invoiceId,
        ),
        { signal },
      ),
    );

  if (
    data.invoiceId !== invoiceId ||

    data.supplierCode !== supplierCode ||

    (
      data.branchId !== undefined &&
      data.branchId !== branchId
    )
  ) {
    throw new Error("Unexpected invoice response.");
  }

  return data;
}

// =====================================================
// EXPORT COMPANY PURCHASE HISTORY
// =====================================================

export function exportCompanyPurchases(
  companyId: number,
  filters: PurchaseFilters,
) {
  const {
    search,
    branchId,
    supplierCode,
    fromDate,
    toDate,
  } = filters;

  return download(
    root(companyId) +
      "/export" +
      query({
        search,
        branchId,
        supplierCode,
        fromDate,
        toDate,
      }),

    "company-purchases-" +
      companyId +
      ".csv",
  );
}