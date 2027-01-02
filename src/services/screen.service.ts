import { z } from "zod";

import { api } from "@/config/api";

import { protectedRequest } from "@/features/auth/session";

import {
  id,
  storePath,
} from "@/features/workspace/management";

import { ApiError } from "@/lib/ims-http";

// =====================================================
// COMMON TYPES
// =====================================================

type Params = Record<string, string | number>;

export type DocumentType =
  | "rfq"
  | "grn"
  | "invoice";

// =====================================================
// QUERY PARAMETERS
// =====================================================

function query(params: Params) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (String(value).trim()) {
      search.set(key, String(value).trim());
    }
  }

  return search.size ? "?" + search : "";
}

// =====================================================
// COMPANY DASHBOARD
// =====================================================

export const dashboardPath = (
  companyId: number,
  period: string,
  uom: string,
) =>
  [
    api.companies,
    id.parse(companyId),
    "dashboard",
  ].join("/") +
  query({ period, uom });

// =====================================================
// STORE LEVEL SCREEN ROUTES
// =====================================================

export const tabPath = (
  companyId: number,
  branchId: number,

  tab:
    | "overview"
    | "inventory"
    | "rfqs"
    | "grns"
    | "purchases",

  params: Params = {},
) =>
  storePath(companyId) +
  "/" +
  id.parse(branchId) +
  "/" +
  tab +
  query(params);

// =====================================================
// RECORD ID VALIDATION
// =====================================================

const uuid = z.string().uuid();

const invoiceIdSchema = z
  .union([
    z.number(),
    z.string().regex(/^\d+$/),
  ])
  .transform(Number)
  .pipe(
    z.number()
      .int()
      .positive()
      .max(2147483647),
  );

const documentTypeSchema = z.enum([
  "rfq",
  "grn",
  "invoice",
]);

// =====================================================
// RFQ / GRN RECORD ROUTES
// =====================================================

export const recordPath = (
  kind: "rfq" | "grn",
  recordId: string,
) =>
  "/api/" +
  kind +
  "/" +
  uuid.parse(recordId);

// =====================================================
// APPROVE OR REJECT RFQ / GRN
// =====================================================

export function review(
  kind: "rfq" | "grn",
  recordId: string,
  action: "approve" | "reject",
  rejectionReason = "",
) {
  return protectedRequest(
    recordPath(kind, recordId) + "/" + action,
    {
      method: "PATCH",

      data:
        action === "reject"
          ? { rejectionReason }
          : {},
    },
  );
}

// =====================================================
// CONVERT GRN TO PURCHASE
// =====================================================

export function convertPurchase(
  recordId: string,
  invoiceDate: string,
  supplierCode: string,
) {
  return protectedRequest(
    recordPath("grn", recordId) +
      "/convert-purchase",
    {
      method: "PATCH",

      data: {
        invoiceDate,

        ...(supplierCode.trim()
          ? {
              supplierCode: supplierCode
                .trim()
                .toUpperCase(),
            }
          : {}),
      },
    },
  );
}

// =====================================================
// PURCHASE INVOICE DETAILS
// =====================================================

export const invoicePath = (
  companyId: number,
  branchId: number,
  grnId: string,
) =>
  tabPath(companyId, branchId, "purchases") +
  "/invoices/" +
  uuid.parse(grnId);

// =====================================================
// PROTECTED FILE DOWNLOAD
// =====================================================

export async function download(
  path: string,
  fileName: string,
) {
  const result = await protectedRequest(path, {
    responseType: "blob",
  });

  if (!(result instanceof Blob) || !result.size) {
    throw new ApiError("File unavailable.");
  }

  const url = URL.createObjectURL(result);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download =
    fileName.replace(/[^a-zA-Z0-9._-]/g, "_") ||
    "download";

  document.body.appendChild(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// =====================================================
// COMMON DYNAMIC DOCUMENT PDF PATH
// RFQ / GRN / SALES INVOICE
// =====================================================

export function documentPdfPath(
  type: DocumentType,
  companyId: number,
  branchId: number,
  recordId: string | number,
) {
  const validType =
    documentTypeSchema.parse(type);

  const validCompanyId =
    id.parse(companyId);

  const validBranchId =
    id.parse(branchId);

  const validRecordId =
    validType === "invoice"
      ? invoiceIdSchema.parse(recordId)
      : uuid.parse(recordId);

  return (
    "/sql/v3/companies/" +
    validCompanyId +
    "/stores/" +
    validBranchId +
    "/documents/" +
    validType +
    "/" +
    encodeURIComponent(String(validRecordId)) +
    "/pdf"
  );
}

// =====================================================
// COMMON DYNAMIC DOCUMENT PDF DOWNLOAD
// =====================================================

export async function documentDownload(
  type: DocumentType,
  companyId: number,
  branchId: number,
  recordId: string | number,
  documentNumber: string,
) {
  const path = documentPdfPath(
    type,
    companyId,
    branchId,
    recordId,
  );

  // DYNAMIC FILE NAME

  const fileName =
    (
      documentNumber.trim() ||
      `${type.toUpperCase()}-${recordId}`
    ).replace(/\.pdf$/i, "") + ".pdf";

  // FETCH GENERATED PDF FROM BACKEND

  const result = await protectedRequest(path, {
    responseType: "blob",
  });

  // VALIDATE PDF RESPONSE

  if (!(result instanceof Blob) || !result.size) {
    throw new ApiError("PDF file unavailable.");
  }

  // CHECK PDF FILE SIGNATURE

  const signature = await result.slice(0, 5).text();

  if (signature !== "%PDF-") {
    throw new ApiError(
      "Server did not return a valid PDF file.",
    );
  }

  // CREATE DOWNLOAD URL

  const url = URL.createObjectURL(result);

  const anchor = document.createElement("a");

  anchor.href = url;

  anchor.download =
    fileName.replace(/[^a-zA-Z0-9._-]/g, "_");

  document.body.appendChild(anchor);

  try {
    anchor.click();
  } finally {
    anchor.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// =====================================================
// DOWNLOAD RFQ PDF
// =====================================================

export function downloadRFQ(
  companyId: number,
  branchId: number,
  rfqId: string,
  rfqNumber: string,
) {
  return documentDownload(
    "rfq",
    companyId,
    branchId,
    rfqId,
    rfqNumber,
  );
}

// =====================================================
// DOWNLOAD GRN PDF
// =====================================================

export function downloadGRN(
  companyId: number,
  branchId: number,
  grnId: string,
  grnNumber: string,
) {
  return documentDownload(
    "grn",
    companyId,
    branchId,
    grnId,
    grnNumber,
  );
}

// =====================================================
// DOWNLOAD GENERATED SALES INVOICE PDF
// =====================================================

export function downloadSalesInvoice(
  companyId: number,
  branchId: number,
  invoiceId: string | number,
  invoiceNumber: string,
) {
  return documentDownload(
    "invoice",
    companyId,
    branchId,
    invoiceId,
    invoiceNumber,
  );
}

// =====================================================
// DOWNLOAD ORIGINAL UPLOADED SUPPLIER INVOICE
// PRESERVE EXISTING FUNCTIONALITY
// =====================================================

export const invoiceDownload = (
  grnId: string,
  fileName: string,
) =>
  download(
    recordPath("grn", grnId) + "/invoice",
    fileName,
  );

// =====================================================
// EXPORT PURCHASE RECORDS
// =====================================================

export const purchaseExport = (
  companyId: number,
  branchId: number,
  params: Params,
) =>
  download(
    tabPath(companyId, branchId, "purchases") +
      "/export" +
      query(params),

    "purchases.csv",
  );