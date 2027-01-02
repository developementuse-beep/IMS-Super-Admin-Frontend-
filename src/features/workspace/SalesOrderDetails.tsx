"use client";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowLeft,
  Download,
  Eye,
} from "lucide-react";

import {
  GridTable,
  Modal,
  Tag,
} from "@/components/workspace/AdminKit";

import {
  actionRow,
} from "./CommerceDemoKit";

import {
  asRecord,
  asRows,
  label,
  money,
  dateLabel,
  statusLabel,
  docLink,

  getCompanyOrderDetails,
  detailsPath,

  downloadCompanyDocument,
  viewCompanyDocument,
  reviewCompanyDocument,

  useSalesResource,

  type ApiRecord,
  type OrderRef,

} from "@/services/companySales.service";

// =====================================================
// COMMON PDF DOWNLOAD BUTTON
// =====================================================

export function SalesPdfButton({

  url,

  name,

  primary = false,

}: {

  url: string | null;

  name: string;

  primary?: boolean;

}) {

  const lock = useRef(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  if (!url) return null;

  return (

    <div style={{ flexShrink: 0 }}>

      <button

        type="button"

        className={
          primary
            ? "primary"
            : "btn2 sm"
        }

        title={"Download " + name}

        aria-label={"Download " + name}

        disabled={busy}

        onClick={async () => {

          if (lock.current) return;

          lock.current = true;

          setBusy(true);

          setError("");

          try {

            await downloadCompanyDocument(
              url,
              name,
            );

          } catch (e) {

            setError(

              e instanceof Error

                ? e.message

                : "Download failed.",

            );

          } finally {

            lock.current = false;

            setBusy(false);

          }

        }}

      >

        <Download />

        {busy

          ? "Downloading…"

          : primary

            ? "Download"

            : null}

      </button>

      {error && (

        <small
          role="alert"
          style={{
            whiteSpace: "normal",
          }}
        >

          {error}

        </small>

      )}

    </div>

  );

}

// =====================================================
// OVERVIEW DATA TILE
// =====================================================

function Tile({

  title,

  value,

}: {

  title: string;

  value: string | number;

}) {

  return (

    <div style={{ minWidth: 0 }}>

      <small>
        {title}
      </small>

      <strong
        style={{
          fontSize: 22,
          display: "block",
          overflowWrap: "anywhere",
        }}
      >

        {value}

      </strong>

    </div>

  );

}

// =====================================================
// DOCUMENT ITEMS TABLE
// =====================================================

function ItemsTable({
  items,
}: {
  items: ApiRecord[];
}) {

  if (!items.length) return null;

  return (

    <GridTable

      headers={[
        "#",
        "Item",
        "Code",
        "Qty.",
        "UOM",
        "Rate",
        "Amount",
      ]}

      rows={items.map(
        (i, index) => [

          index + 1,

          label(

            i.product_name,

            i.material_description,

            i.item_name,

            i.item_description,

            i.name,

            i.productName,

          ),

          label(

            i.item_code,

            i.product_code,

            i.sku,

            i.itemCode,

          ),

          label(

            i.quantity,

            i.qty,

            i.packed_quantity,

          ),

          label(
            i.unit,
            i.uom,
          ),

          money(

            i.unit_price ??

              i.rate ??

              i.unitPrice,

          ),

          money(

            i.total_amount ??

              i.amount ??

              i.subtotal ??

              i.value,

          ),

        ],
      )}

    />

  );

}

// =====================================================
// ACTUAL PDF PREVIEW
// =====================================================

function PdfPreview({
  blob,
}: {
  blob: Blob;
}) {

  const frame =
    useRef<HTMLIFrameElement>(null);

  useEffect(() => {

    const url =
      URL.createObjectURL(blob);

    if (frame.current) {

      frame.current.src = url;

    }

    return () =>
      URL.revokeObjectURL(url);

  }, [blob]);

  return (

    <iframe

      ref={frame}

      title="Document PDF preview"

      style={{

        width: "100%",

        height: "70vh",

        border: 0,

      }}

    />

  );

}

// =====================================================
// LIVE DOCUMENT PREVIEW MODAL
// =====================================================

function DocumentPreview({

  selection,

  close,

}: {

  selection: {

    name: string;

    url: string;

  };

  close: () => void;

}) {

  const {
    data,
    error,
    loading,
  } = useSalesResource(

    selection.url,

    viewCompanyDocument,

  );

  const raw = data?.data;

  const inner =
    asRecord(raw?.data);

  const envelope =
    Object.keys(inner).length

      ? inner

      : asRecord(raw);

  const nested = asRecord(

    envelope.invoice ??

    envelope.sales_order ??

    envelope.packing_list ??

    envelope.delivery_challan ??

    envelope.document

  );

  const root = {

    ...envelope,

    ...nested,

  };

  // SHOW BUSINESS FIELDS ONLY

  const fields = Object.entries(root)

    .filter(([key, value]) =>

      !/(?:token|password|secret|_url|_id|^id$|^success$)/i.test(key) &&

      (
        typeof value === "string" ||

        typeof value === "number" ||

        typeof value === "boolean"
      )

    )

    .map(([key, value]) => [

      statusLabel(key),

      label(
        typeof value === "boolean"

          ? String(value)

          : value
      ),

    ]);

  const items = asRows(

    root.items ??

    root.products ??

    asRecord(root.invoice).items

  );

  return (

    <Modal

      title={selection.name}

      close={close}

    >

      {loading ? (

        <p role="status">
          Loading document…
        </p>

      ) : error ? (

        <p role="alert">
          {error}
        </p>

      ) : data?.pdf ? (

        <PdfPreview blob={data.pdf} />

      ) : raw && (

        <>

          {!!fields.length && (

            <GridTable
              headers={[
                "Field",
                "Value",
              ]}

              rows={fields}
            />

          )}

          <ItemsTable items={items} />

          {!fields.length &&
            !items.length && (

              <p>
                No supported preview fields
                returned by the API.
              </p>

            )}

        </>

      )}

    </Modal>

  );

}

// =====================================================
// APPROVAL DECISION TYPE
// =====================================================

type Decision = {

  name: string;

  url: string;

  action:
    | "approve"
    | "reject";

};

// =====================================================
// APPROVE / REJECT MODAL
// =====================================================

function DecisionDialog({

  decision,

  close,

  done,

}: {

  decision: Decision;

  close: () => void;

  done: () => void;

}) {

  const lock = useRef(false);

  const [busy, setBusy] =
    useState(false);

  const [reason, setReason] =
    useState("");

  const [error, setError] =
    useState("");

  return (

    <Modal

      title={

        statusLabel(decision.action) +

        " " +

        decision.name

      }

      close={() => {

        if (!lock.current) close();

      }}

    >

      <form

        onSubmit={async (e) => {

          e.preventDefault();

          if (lock.current) return;

          lock.current = true;

          setBusy(true);

          setError("");

          try {

            await reviewCompanyDocument(

              decision.url,

              decision.action,

              reason,

            );

            done();

          } catch (e) {

            setError(

              e instanceof Error

                ? e.message

                : "Operation failed.",

            );

          } finally {

            lock.current = false;

            setBusy(false);

          }

        }}

      >

        {decision.action === "reject" ? (

          <label>

            Rejection Reason

            <input

              required

              maxLength={500}

              disabled={busy}

              value={reason}

              onChange={(e) =>
                setReason(e.target.value)
              }

            />

          </label>

        ) : (

          <p>
            Approve this document?
          </p>

        )}

        {error && (

          <p role="alert">
            {error}
          </p>

        )}

        <footer>

          <button

            type="button"

            className="btn2"

            disabled={busy}

            onClick={close}

          >

            Cancel

          </button>

          <button

            type="submit"

            className="primary"

            disabled={

              busy ||

              (
                decision.action === "reject" &&

                !reason.trim()
              )

            }

          >

            {busy

              ? "Saving…"

              : statusLabel(
                  decision.action,
                )}

          </button>

        </footer>

      </form>

    </Modal>

  );

}

// =====================================================
// SALES DOCUMENT TYPES
// =====================================================

type DocumentKind =

  | "Packing List"

  | "Delivery Challan"

  | "Invoice";

// =====================================================
// ACTUAL DOCUMENT NUMBER
// =====================================================

function documentName(
  row: ApiRecord,
) {

  return label(

    row.packing_number,

    row.dc_number,

    row.challan_number,

    row.invoice_no,

    row.invoice_number,

    row.number,

  );

}

// =====================================================
// DYNAMIC DOCUMENT CARD
// =====================================================

function DocumentTile({

  title,

  row,

  view,

  select,

}: {

  title: string;

  row: ApiRecord;

  view: (
    selection: {
      name: string;
      url: string;
    }
  ) => void;

  select: (
    decision: Decision
  ) => void;

}) {

  const name =
    documentName(row);

  const viewUrl =
    docLink(row, "view_url");

  const approveUrl =
    docLink(row, "approve_url");

  const rejectUrl =
    docLink(row, "reject_url");

  const flags =
    asRecord(row.actions);

  const canApprove = (

    row.can_approve ??

    flags.can_approve

  ) === true;

  const canReject = (

    row.can_reject ??

    flags.can_reject ??

    canApprove

  ) === true;

  return (

    <div
      style={{
        flex: "1 1 210px",
        minWidth: 0,
      }}
    >

      <div
        className="row"
        style={{
          gap: 10,
        }}
      >

        <b>{title}</b>

        <small>

          {dateLabel(

            row.created_at ??

            row.invoice_date ??

            row.date

          )}

        </small>

      </div>

      <p
        style={{
          marginTop: 8,
          overflowWrap: "anywhere",
        }}
      >

        {name}

      </p>

      <Tag

        label={statusLabel(

          row.status_label ??

          row.approval_state ??

          row.workflow_state ??

          row.status

        )}

      />

      {title.startsWith("Invoice") && (

        <p>

          {money(

            row.amount ??

            row.total_amount

          )}

        </p>

      )}

      {/* DOCUMENT ACTIONS */}

      <div
        style={{
          ...actionRow,
          flexWrap: "wrap",
          marginTop: 12,
        }}
      >

        {viewUrl && (

          <button

            className="btn2 sm"

            onClick={() =>
              view({
                name,
                url: viewUrl,
              })
            }

          >

            <Eye />

            View

          </button>

        )}

        <SalesPdfButton

          url={docLink(
            row,
            "pdf_url",
          )}

          name={name}

        />

        {canApprove && approveUrl && (

          <button

            className="primary"

            onClick={() =>
              select({

                name,

                url: approveUrl,

                action: "approve",

              })
            }

          >

            Approve

          </button>

        )}

        {canReject && rejectUrl && (

          <button

            className="btn2"

            onClick={() =>
              select({

                name,

                url: rejectUrl,

                action: "reject",

              })
            }

          >

            Reject

          </button>

        )}

      </div>

    </div>

  );

}

// =====================================================
// SALES ORDER DETAILS MAIN SCREEN
// =====================================================

export default function SalesOrderDetails({

  companyId,

  orderRef,

  detailsUrl,

  back,

}: {

  companyId: string;

  orderRef: OrderRef;

  detailsUrl?: string | null;

  back: () => void;

}) {

  const [version, setVersion] =
    useState(0);

  const [view, setView] =
    useState<{
      name: string;
      url: string;
    } | null>(null);

  const [decision, setDecision] =
    useState<Decision | null>(null);

  const [notice, setNotice] =
    useState("");

  // ===================================================
  // LIVE SALES ORDER DETAILS API
  // ===================================================

  const path = detailsPath(

    companyId,

    orderRef,

    detailsUrl,

  );

  const {

    data,

    error,

    loading,

  } = useSalesResource(

    path,

    getCompanyOrderDetails,

    version,

  );

  // ===================================================
  // RESPONSE DATA
  // ===================================================

  const overview =
    data?.overview ?? {};

  const customer =
    data?.customer ?? {};

  const order =
    data?.sales_order ?? {};

  const terms =
    data?.order_details ?? {};

  const quantities =
    data?.quantity_summary ?? {};

  const financial =
    data?.financial_summary ?? {};

  const soNumber = label(

    overview.so_number,

    order.so_number,

    order.number,

  );

  const customerName = label(

    customer.name,

    overview.customer_name,

  );

  const orderValue =

    terms.total_amount ??

    terms.order_value ??

    overview.total_amount ??

    overview.order_value ??

    order.amount ??

    order.order_value ??

    order.total_amount ??

    financial.total_order_value;

  // ===================================================
  // ONLY AVAILABLE DOCUMENTS
  // ===================================================

  const packing =
    data?.sections?.packing_lists === false

      ? []

      : data?.packing_lists ?? [];

  const challans =
    data?.sections?.delivery_challans === false

      ? []

      : data?.delivery_challans ?? [];

  const invoices =
    data?.sections?.invoices === false

      ? []

      : data?.invoices ?? [];

  const quantityRows = asRows(

    quantities.quantities ??

    data?.quantities

  );

  const mixed =

    quantities.mixed_units === true ||

    data?.mixed_units === true;

  const soView =
    docLink(
      order,
      "view_url",
    );

  // ===================================================
  // COMMERCIAL TERMS
  // ===================================================

  const termFields = [

    [
      "Payment Terms",

      label(
        terms.payment_terms,
        terms.payment_term,
      ),
    ],

    [
      "Billing Address",

      label(
        terms.billing_address,
        terms.bill_to,
      ),
    ],

    [
      "Delivery Address",

      label(
        terms.delivery_address,
        terms.shipping_address,
      ),
    ],

    [
      "Remarks",

      label(
        terms.remarks,
        terms.notes,
      ),
    ],

  ].filter(
    ([, value]) => value !== "—",
  );

  // ===================================================
  // FINANCIAL SUMMARY
  // ===================================================

  const financialFields = [

    [
      "Total Order Value",

      money(
        financial.total_order_value ??
        financial.order_value,
      ),
    ],

    [
      "Invoiced Value",

      money(
        financial.total_invoiced_value ??
        financial.invoiced_value,
      ),
    ],

    [
      "Pending Value",

      money(financial.pending_value),
    ],

  ].filter(
    ([, value]) => value !== "—",
  );

  // ===================================================
  // DOCUMENT SECTION
  // ===================================================

  function section(

    kind: DocumentKind,

    rows: ApiRecord[],

  ) {

    if (!rows.length) return null;

    return (

      <section
        className="box row"

        style={{
          padding: 20,
          gap: 24,
          alignItems: "flex-start",
          flexWrap: "wrap",
        }}
      >

        {rows.map((row, index) => (

          <DocumentTile

            key={

              kind +

              ":" +

              label(
                row.id,
                documentName(row),
              ) +

              ":" +

              index

            }

            title={
              kind +
              " " +
              (index + 1)
            }

            row={row}

            view={setView}

            select={setDecision}

          />

        ))}

      </section>

    );

  }

  // ===================================================
  // MAIN SALES ORDER DETAILS
  // ===================================================

  return (

    <section
      style={{
        display: "grid",
        gap: 20,
        minWidth: 0,
      }}
    >

      {/* BACK NAVIGATION */}

      <div className="between">

        <button

          className="link"

          onClick={back}

        >

          <ArrowLeft />

          Back to Sales

        </button>

        <button

          className="btn2"

          onClick={() =>
            setVersion((v) => v + 1)
          }

        >

          Refresh

        </button>

      </div>

      {/* SUCCESS NOTICE */}

      {notice && (

        <p role="status">

          {notice}

        </p>

      )}

      {loading ? (

        <p role="status">

          Loading sales order…

        </p>

      ) : error ? (

        <div role="alert">

          {error}{" "}

          <button

            className="btn2"

            onClick={() =>
              setVersion((v) => v + 1)
            }

          >

            Retry

          </button>

        </div>

      ) : data && (

        <>

          {/* ===========================================
              TOP OVERVIEW CARD
          =========================================== */}

          <h2>Overview</h2>

          <section

            className="box"

            style={{

              padding: 20,

              display: "grid",

              gap: 20,

              gridTemplateColumns:
                "repeat(auto-fit,minmax(165px,1fr))",

            }}

          >

            <Tile

              title="Sales Order"

              value={soNumber}

            />

            <Tile

              title="Customer"

              value={customerName}

            />

            <Tile

              title="Packing List"

              value={
                packing
                  .map(documentName)
                  .join(", ") || "—"
              }

            />

            <Tile

              title="Delivery Challan"

              value={
                challans
                  .map(documentName)
                  .join(", ") || "—"
              }

            />

            <Tile

              title="Invoice"

              value={
                invoices
                  .map(documentName)
                  .join(", ") || "—"
              }

            />

          </section>

          {/* ===========================================
              SALES ORDER CARD
          =========================================== */}

          <section

            className="box between"

            style={{
              padding: 20,
              gap: 20,
              flexWrap: "wrap",
            }}

          >

            <div>

              <div className="row">

                <b>{soNumber}</b>

                <Tag

                  label={statusLabel(

                    order.status_label ??

                    overview.status ??

                    order.status ??

                    terms.status

                  )}

                />

              </div>

              <p style={{ marginTop: 10 }}>

                Client: {customerName}

              </p>

              <small>

                Store:{" "}

                {label(
                  data.store.store_name,
                  data.store.name,
                )}

              </small>

              <br />

              <small>

                Quotation:{" "}

                {label(
                  overview.quotation_no,
                  order.quotation_no,
                )}

              </small>

              <br />

              <small>

                Date:{" "}

                {dateLabel(

                  order.created_at ??

                  overview.created_at ??

                  terms.created_at

                )}

              </small>

            </div>

            <div
              style={{
                textAlign: "right",
              }}
            >

              <Tile

                title="Total Amount"

                value={money(orderValue)}

              />

              <div
                style={{
                  ...actionRow,
                  marginTop: 12,
                }}
              >

                {soView && (

                  <button

                    className="btn2 sm"

                    onClick={() =>
                      setView({

                        name: soNumber,

                        url: soView,

                      })
                    }

                  >

                    <Eye />

                    View

                  </button>

                )}

                <SalesPdfButton

                  url={docLink(
                    order,
                    "pdf_url",
                  )}

                  name={soNumber}

                  primary

                />

              </div>

            </div>

          </section>

          {/* ===========================================
              REAL QUANTITY SUMMARY
          =========================================== */}

          <section
            className="box row"

            style={{
              padding: 20,
              gap: 32,
              flexWrap: "wrap",
            }}
          >

            {mixed && quantityRows.length ? (

              <GridTable

                headers={[
                  "UOM",
                  "Total Items",
                  "Items Sent",
                  "Pending Items",
                ]}

                rows={quantityRows.map(
                  (q) => [

                    label(
                      q.uom,
                      q.unit,
                    ),

                    label(
                      q.total_items,
                      q.total_quantity,
                    ),

                    label(
                      q.items_sent,
                      q.sent_quantity,
                    ),

                    label(
                      q.pending_items,
                      q.pending_quantity,
                    ),

                  ]
                )}

              />

            ) : mixed ? (

              <p>
                Mixed units – quantities
                unavailable by unit.
              </p>

            ) : (

              <>

                <Tile

                  title="Total Items"

                  value={label(
                    quantities.total_items,
                  )}

                />

                <Tile

                  title="Items Sent"

                  value={label(
                    quantities.items_sent,
                  )}

                />

                <Tile

                  title="Pending Items"

                  value={label(
                    quantities.pending_items,
                  )}

                />

              </>

            )}

          </section>

          {/* ===========================================
              DYNAMIC DOCUMENT SECTIONS
          =========================================== */}

          {section(
            "Packing List",
            packing,
          )}

          {section(
            "Delivery Challan",
            challans,
          )}

          {section(
            "Invoice",
            invoices,
          )}

          {/* ===========================================
              FINANCIAL SUMMARY
          =========================================== */}

          {!!financialFields.length && (

            <section

              className="box row"

              style={{
                padding: 20,
                gap: 32,
                flexWrap: "wrap",
              }}

            >

              {financialFields.map(
                ([title, value]) => (

                  <Tile

                    key={title}

                    title={title}

                    value={value}

                  />

                ),
              )}

            </section>

          )}

          {/* COMMERCIAL TERMS */}

          {!!termFields.length && (

            <>

              <h3>
                Order Terms
              </h3>

              <GridTable

                headers={[
                  "Field",
                  "Value",
                ]}

                rows={termFields}

              />

            </>

          )}

          {/* SALES ORDER ITEMS */}

          {data.items.length > 0 && (

            <>

              <h3>
                Order Items
              </h3>

              <ItemsTable
                items={data.items}
              />

            </>

          )}

        </>

      )}

      {/* ===============================================
          ACTUAL DOCUMENT VIEW MODAL
      =============================================== */}

      {view && (

        <DocumentPreview

          key={view.url}

          selection={view}

          close={() =>
            setView(null)
          }

        />

      )}

      {/* ===============================================
          APPROVE / REJECT MODAL
      =============================================== */}

      {decision && (

        <DecisionDialog

          decision={decision}

          close={() =>
            setDecision(null)
          }

          done={() => {

            setDecision(null);

            setNotice(
              "Operation completed successfully.",
            );

            setVersion((v) => v + 1);

          }}

        />

      )}

    </section>

  );

}