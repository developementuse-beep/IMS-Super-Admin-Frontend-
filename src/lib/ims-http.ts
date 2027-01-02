import axios from "axios";
import { api } from "@/config/api";

// =====================================================
// CUSTOM API ERROR
// =====================================================

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// =====================================================
// API URL BUILDER
// =====================================================

export function apiUrl(
  path: string,
  root = api.baseUrl(),
): string {
  if (!root) {
    throw new ApiError(
      "Missing NEXT_PUBLIC_IMS_API_URL."
    );
  }

  let base: URL;
  let target: URL;

  try {
    base = new URL(
      root.replace(/\/+$/, "") + "/"
    );

    target = new URL(path, base);
  } catch {
    throw new ApiError(
      "Invalid API configuration."
    );
  }

  // ===================================================
  // LOCAL DEVELOPMENT
  // ===================================================

  const local = [
    "localhost",
    "127.0.0.1",
    "[::1]",
  ].includes(base.hostname);

  // ===================================================
  // RFQ AND GRN RECORD ROUTES
  // ===================================================

  const recordRoute =
    /^\/api\/(?:rfq|grn)\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/(?:approve|reject|invoice|convert-purchase))?$/i;

  const allowedRecord =
    base.pathname === "/sql/v3/" &&
    recordRoute.test(path) &&
    target.pathname === path &&
    !target.search;

  // ===================================================
  // SALES FINANCE API ROUTES — NEW
  // ===================================================

  const financeRoute =
    /^\/sql\/finance\/(?:admin\/dashboard|banks|vouchers(?:\/[1-9]\d*(?:\/pdf)?)?|invoices\/[1-9]\d*\/(?:voucher-form|vouchers))$/;

  const allowedFinance =
    base.pathname === "/sql/v3/" &&
    financeRoute.test(target.pathname) &&
    path.split("?")[0] === target.pathname;

  // ===================================================
  // API SECURITY VALIDATION
  // ===================================================

  if (
    (
      base.protocol !== "https:" &&
      !(local && base.protocol === "http:")
    ) ||

    base.username ||
    base.password ||
    base.search ||
    base.hash ||

    !path ||

    target.origin !== base.origin ||

    target.username ||
    target.password ||
    target.hash ||

    (
      !target.pathname.startsWith(base.pathname) &&
      !allowedRecord &&
      !allowedFinance
    )
  ) {
    throw new ApiError(
      "Invalid IMS endpoint."
    );
  }

  return target.href;
}

// =====================================================
// AXIOS INSTANCE
// =====================================================

const http = axios.create({
  adapter: "fetch",

  fetchOptions: {
    redirect: "error",

    cache: "no-store",

    referrerPolicy: "no-referrer",
  },

  timeout: api.timeout,

  withCredentials: false,

  headers: {
    Accept: "application/json",
  },
});

// =====================================================
// REQUEST TYPES
// =====================================================

export type Options = {
  method?:
    | "GET"
    | "POST"
    | "PATCH"
    | "PUT"
    | "DELETE";

  data?: unknown;

  signal?: AbortSignal;

  responseType?: "blob";
};

// =====================================================
// CENTRALIZED REQUEST HANDLER
// =====================================================

export async function request(
  path: string,
  options: Options = {},
  bearer?: string,
): Promise<unknown> {
  const url = apiUrl(path);

  try {
    const response = await http.request<unknown>({
      ...options,

      url,

      headers: bearer
        ? {
            Authorization: `Bearer ${bearer}`,
          }
        : {},
    });

    return response.status === 204
      ? { success: true }
      : response.data;

  } catch (error) {

    // =================================================
    // CANCELLED REQUEST
    // =================================================

    if (options.signal?.aborted) {
      throw new ApiError(
        "Request cancelled."
      );
    }

    // =================================================
    // UNKNOWN REQUEST ERROR
    // =================================================

    if (!axios.isAxiosError(error)) {
      throw new ApiError(
        "Request failed."
      );
    }

    const status =
      error.response?.status ?? 0;

    // =================================================
    // VALIDATION AND RESOURCE ERRORS
    // =================================================

    if (
      [400, 404, 409, 422, 503].includes(status)
    ) {
      const body = error.response?.data;

      const message =
        body?.error || body?.message;

      const fallback =
        status === 409
          ? "Code or email already exists."

          : status === 404
            ? "Record unavailable."

            : status === 503
              ? "Service unavailable."

              : "Check the submitted fields.";

      throw new ApiError(
        typeof message === "string" &&
          message.length <= 160 &&
          status < 500

          ? message
          : fallback,

        status,
      );
    }

    // =================================================
    // RATE LIMIT
    // =================================================

    if (status === 429) {
      throw new ApiError(
        "Too many requests. Wait before retrying.",
        status,
      );
    }

    // =================================================
    // ACCESS DENIED
    // =================================================

    if (status === 403) {
      throw new ApiError(
        "Access denied.",
        status,
      );
    }

    // =================================================
    // SESSION EXPIRED
    // =================================================

    if (status === 401) {
      throw new ApiError(
        "Your session expired. Sign in again.",
        status,
      );
    }

    // =================================================
    // REQUEST TIMEOUT
    // =================================================

    if (
      error.code === "ETIMEDOUT" ||
      error.code === "ECONNABORTED"
    ) {
      throw new ApiError(
        "The server took too long. Please retry."
      );
    }

    // =================================================
    // SERVER AND NETWORK ERRORS
    // =================================================

    throw new ApiError(
      status >= 500

        ? "Service unavailable. Try again later."

        : status
          ? "Request rejected. Check your details."

          : "Cannot reach the service. Check your connection.",

      status,
    );
  }
}