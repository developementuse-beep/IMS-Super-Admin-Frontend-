"use client";

import { useState } from "react";

import {
  ArrowLeft,
  Download,
  Eye,
} from "lucide-react";

import {
  dateLabel,
  money,
} from "./demoData";

import type {
  DemoOrder,
  DemoSale,
} from "./commerceDemo";

import {
  DocumentModal,
  actionRow,
  exportDocument,
} from "./CommerceDemoKit";

import {
  Tag,
} from "@/components/workspace/AdminKit";

// =====================================================
// SALES ORDER DETAILS
// =====================================================

export default function SalesOrderDetails({
  group,
  order,
  back,
}: {
  group: DemoSale;
  order: DemoOrder;
  back: () => void;
}) {
  const [document, setDocument] =
    useState("");

  const complete =
    order.status === "Completed";

  const suffix =
    order.number.replace("SO-", "");

  // ===================================================
  // DUMMY DOCUMENT NUMBERS
  // ===================================================

  const packing = [
    "PL-" + suffix + "-01",
    "PL-" + suffix + "-02",
  ];

  const challan = [
    "DC-" + suffix + "-01",
    "DC-" + suffix + "-02",
  ];

  const invoices = [
    "INV-" + suffix + "-01",
    "INV-" + suffix + "-02",
  ];

  // ===================================================
  // DOCUMENT ACTION BUTTONS
  // ===================================================

  function actions(
    number: string,
    primary = false
  ) {
    return (
      <div
        style={{
          ...actionRow,

          marginTop: 12,
        }}
      >
        <button
          className="btn2 sm"
          onClick={() =>
            setDocument(number)
          }
        >
          <Eye />

          View
        </button>

        <button
          className={
            primary
              ? "primary"
              : "btn2 sm"
          }
          title="Download demo CSV"
          onClick={() =>
            exportDocument(
              number,
              order.items
            )
          }
        >
          <Download />

          {primary
            ? "Download"
            : null}
        </button>
      </div>
    );
  }

  // ===================================================
  // OVERVIEW DATA TILE
  // ===================================================

  function tile(
    label: string,
    value: string | number
  ) {
    return (
      <div key={label}>
        <small>
          {label}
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

  // ===================================================
  // DOCUMENT CARD
  // ===================================================

  function documentTile(
    label: string,
    number: string
  ) {
    return (
      <div
        style={{
          flex: "1 1 210px",
        }}
      >
        <div
          className="row"
          style={{
            gap: 10,
          }}
        >
          <b>
            {label}
          </b>

          <small>
            {dateLabel(order.date)}
          </small>
        </div>

        <small
          style={{
            marginTop: 8,
          }}
        >
          {number}
        </small>

        {actions(number)}
      </div>
    );
  }

  // ===================================================
  // MAIN SALES ORDER OVERVIEW
  // ===================================================

  return (
    <section
      style={{
        display: "grid",
        gap: 20,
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

        <small>
          Demo data
        </small>
      </div>

      {/* ===============================================
          TOP OVERVIEW CARD
      =============================================== */}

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
        {tile(
          "Sales Order",
          order.number
        )}

        {tile(
          "Customer",
          group.customer
        )}

        {tile(
          "Packing List",
          packing[0]
        )}

        {tile(
          "Delivery Challan",
          complete
            ? challan[0]
            : "—"
        )}

        {tile(
          "Invoice",
          complete
            ? invoices[0]
            : "—"
        )}
      </section>

      {/* ===============================================
          SALES ORDER CARD
      =============================================== */}

      <section
        className="box between"
        style={{
          padding: 20,

          gap: 20,
        }}
      >
        <div>
          <div className="row">
            <b>
              {order.number}
            </b>

            <Tag label="Created" />
          </div>

          <p
            style={{
              marginTop: 10,
            }}
          >
            Client: {group.customer}
          </p>

          <small>
            Quotation: {order.quotation}
          </small>

          <small>
            Date: {dateLabel(order.date)}
          </small>
        </div>

        <div
          style={{
            textAlign: "right",
          }}
        >
          {tile(
            "Total Amount",
            money(order.amount)
          )}

          {actions(
            order.number,
            true
          )}
        </div>
      </section>

      {/* ===============================================
          PACKING LIST CARD
      =============================================== */}

      <section
        className="box row"
        style={{
          padding: 20,

          gap: 24,

          alignItems: "flex-start",
        }}
      >
        {/* FIRST PACKING LIST */}

        {documentTile(
          "Packing List 1",
          packing[0]
        )}

        {/* SECOND PACKING LIST */}

        {complete ? (
          documentTile(
            "Packing List 2",
            packing[1]
          )
        ) : (
          <div
            className="row"
            style={{
              flex: "1 1 180px",
            }}
          >
            <b>
              Packing List 2
            </b>

            <Tag label="Pending" />
          </div>
        )}

        {/* QUANTITY SUMMARY */}

        <div
          className="row"
          style={{
            gap: 32,

            marginLeft: "auto",

            textAlign: "right",
          }}
        >
          {tile(
            "Total Items",
            order.totalItems
          )}

          {tile(
            "Items sent",
            order.sentItems
          )}

          {tile(
            "Pending Items",
            order.totalItems -
              order.sentItems
          )}
        </div>
      </section>

      {/* ===============================================
          COMPLETED SALES ORDER DOCUMENTS
      =============================================== */}

      {complete && (
        <>
          {/* DELIVERY CHALLAN CARD */}

          <section
            className="box row"
            style={{
              padding: 20,

              gap: 24,

              alignItems: "flex-start",
            }}
          >
            {documentTile(
              "Delivery Challan 1",
              challan[0]
            )}

            {documentTile(
              "Delivery Challan 2",
              challan[1]
            )}
          </section>

          {/* INVOICE CARD */}

          <section
            className="box row"
            style={{
              padding: 20,

              gap: 24,

              alignItems: "flex-start",
            }}
          >
            {documentTile(
              "Invoice 1",
              invoices[0]
            )}

            {documentTile(
              "Invoice 2",
              invoices[1]
            )}

            <div
              style={{
                marginLeft: "auto",

                textAlign: "right",
              }}
            >
              {tile(
                "Total Amount",
                money(order.amount)
              )}

              <button
                className="primary"
                style={{
                  marginTop: 12,
                }}
                onClick={() =>
                  exportDocument(
                    order.number + "-invoices",
                    order.items
                  )
                }
              >
                <Download />

                Download summary
              </button>
            </div>
          </section>
        </>
      )}

      {/* ===============================================
          VIEW DOCUMENT MODAL
      =============================================== */}

      {document && (
        <DocumentModal
          number={document}
          items={order.items}
          close={() =>
            setDocument("")
          }
        >
          <p>
            {group.customer}

            {" "}·{" "}

            {dateLabel(order.date)}
          </p>

          <small>
            Sample order items,
            not a finalized document.
          </small>
        </DocumentModal>
      )}
    </section>
  );
}