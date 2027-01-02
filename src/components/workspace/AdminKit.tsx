"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type FormEvent,
} from "react";

import {
  X,
  Search,
  ArrowLeft,
  Check,
  Building2,
  CalendarDays,
  ListFilter,
  Download,
} from "lucide-react";

import {
  csv,
  type Fields,
} from "@/features/workspace/demoData";

import CardIcon from "./CardIcon";

// =====================================================
// COMMON TYPES
// =====================================================

export type Edit = (
  data: import("@/features/workspace/demoData").DB
) => void;

export type Save = (
  edit: Edit,
  message: string
) => void;

// =====================================================
// MODAL COMPONENT
// =====================================================

export function Modal({
  title,
  children,
  close,
  icon,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  icon?: ReactNode;
}) {
  const dialog =
    useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current!;

    d.showModal();

    const prev =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    return () => {
      d.close();

      document.body.style.overflow =
        prev;
    };
  }, []);

  return (
    <dialog
      ref={dialog}

      className="pop"

      aria-label={title}

      onCancel={close}

      onClick={(e) => {
        if (
          e.target === dialog.current
        ) {
          close();
        }
      }}
    >
      <div>
        <div className="between">
          <h2>
            {icon}

            {title}
          </h2>

          <button
            aria-label="Close"

            onClick={close}
          >
            <X />
          </button>
        </div>

        {children}
      </div>
    </dialog>
  );
}

// =====================================================
// DASHBOARD NAVIGATION LISTENER
// =====================================================

function subscribeDashboardHash(
  callback: () => void,
) {
  window.addEventListener(
    "hashchange",
    callback,
  );

  return () =>
    window.removeEventListener(
      "hashchange",
      callback,
    );
}

// =====================================================
// GET SELECTED DASHBOARD COMPANY ID
// =====================================================

function getDashboardCompanyId() {
  if (
    window.location.pathname.replace(
      /\/+$/,
      "",
    ) !== "/workspace/super-admin"
  ) {
    return "";
  }

  return (
    window.location.hash.match(
      /^#([1-9]\d*)\/dashboard$/,
    )?.[1] || ""
  );
}

// =====================================================
// DASHBOARD CARD REDIRECTION
// =====================================================

const dashboardCardTargets: Readonly<
  Record<string, "stores" | "approvals">
> = {
  "Total Stores": "stores",

  "Total No. of Items": "stores",

  "Total Quantity": "stores",

  "Inventory Value": "stores",

  "Pending RFQs": "approvals",

  "Pending SOs": "approvals",
};

// =====================================================
// CARDS COMPONENT — UPDATED CLICKABLE CARDS
// =====================================================

export function Cards({
  data,
}: {
  data: [string, string | number][];
}) {
  const companyId = useSyncExternalStore(
    subscribeDashboardHash,

    getDashboardCompanyId,

    () => "",
  );

  return (
    <div className="stats">
      {data.map(([name, num]) => {
        const isRealtime =
          /\(Realtime\)$/i.test(name);

        const label = name
          .replace(
            /\s*\(Realtime\)$/i,
            "",
          )
          .trim();

        // =============================================
        // GET REDIRECTION TARGET
        // =============================================

        const target =
          Object.prototype.hasOwnProperty.call(
            dashboardCardTargets,
            label,
          )

            ? dashboardCardTargets[label]

            : undefined;

        const href =
          companyId && target

            ? "#" +
              companyId +
              "/" +
              target

            : "";

        // =============================================
        // EXISTING CARD CONTENT
        // =============================================

        const content = (
          <>
            <i>
              <CardIcon label={name} />
            </i>

            <div>
              <small>
                {label}

                {isRealtime && (
                  <span
                    style={{
                      display: "inline-flex",

                      alignItems: "center",

                      gap: "4px",

                      marginLeft: "7px",

                      color: "#16a34a",

                      fontSize: "10px",

                      fontWeight: 500,

                      whiteSpace: "nowrap",
                    }}
                  >
                    <span
                      aria-hidden="true"

                      style={{
                        display: "inline-block",

                        width: "6px",

                        height: "6px",

                        borderRadius: "50%",

                        backgroundColor: "#22c55e",

                        flexShrink: 0,
                      }}
                    />

                    Real Time
                  </span>
                )}
              </small>

              <strong>
                {num.toLocaleString("en-IN")}
              </strong>
            </div>
          </>
        );

        // =============================================
        // CLICKABLE DASHBOARD CARDS
        // =============================================

        if (href) {
          return (
            <a
              key={name}

              className="stat box"

              href={href}

              title={
                target === "stores"

                  ? "View Store Overview"

                  : "View Approvals"
              }

              style={{
                color: "inherit",

                textDecoration: "none",

                cursor: "pointer",

                transition:
                  "border-color 0.18s ease, background-color 0.18s ease",
              }}

              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor =
                  "var(--blue)";

                e.currentTarget.style.backgroundColor =
                  "var(--tint)";
              }}

              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor =
                  "";

                e.currentTarget.style.backgroundColor =
                  "";
              }}

              onClick={(e) => {
                if (
                  !e.ctrlKey &&
                  !e.metaKey &&
                  !e.shiftKey &&
                  !e.altKey
                ) {
                  window.scrollTo(0, 0);
                }
              }}
            >
              {content}
            </a>
          );
        }

        // =============================================
        // OTHER SCREENS — NORMAL CARDS
        // =============================================

        return (
          <section
            className="stat box"

            key={name}
          >
            {content}
          </section>
        );
      })}
    </div>
  );
}

// =====================================================
// GRID TABLE
// =====================================================

export function GridTable({
  headers,
  rows,
}: {
  headers: string[];

  rows: ReactNode[][];
}) {
  return (
    <div className="tablewrap box">
      <table>
        <thead>
          <tr>
            {headers.map((x, i) => (
              <th key={i}>
                {x}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.length ? (
            rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={headers.length}

                className="empty"
              >
                No records found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

// =====================================================
// SEARCH BOX
// =====================================================

export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;

  set: (v: string) => void;

  placeholder: string;
}) {
  return (
    <div className="find">
      <Search />

      <input
        aria-label={placeholder}

        type="search"

        placeholder={placeholder}

        value={value}

        onChange={(e) =>
          set(e.target.value)
        }
      />
    </div>
  );
}

// =====================================================
// STATUS TAG
// =====================================================

export function Tag({
  label,
}: {
  label: string;
}) {
  return (
    <span
      className={
        "state " +

        (
          /reject|out of stock|inactive/i.test(
            label,
          )

            ? "bad"

            : /pending|low stock/i.test(
                label,
              )

              ? "wait"

              : /converted|confirmed/i.test(
                  label,
                )

                ? "blue"

                : ""
        )
      }
    >
      {label}
    </span>
  );
}

// =====================================================
// TABLE TOOLS
// =====================================================

export function Tools({
  placeholder,
  filters = [],
  dates = false,
  download,
  children,
}: {
  placeholder: string;

  filters?: string[];

  dates?: boolean;

  download?: {
    name: string;
    head: string[];
  };

  children: (
    test: (
      text: string,
      filter?: string,
      day?: string,
    ) => boolean,
  ) => ReactNode;
}) {
  const [q, Q] = useState("");

  const [f, F] = useState("");

  const [start, S] = useState("");

  const [end, E] = useState("");

  const [open, O] = useState("");

  const panel =
    useRef<HTMLDivElement>(null);

  // ===================================================
  // CLEAR FILTERS
  // ===================================================

  function clear() {
    Q("");

    F("");

    S("");

    E("");

    O("");
  }

  // ===================================================
  // FILTER TABLE DATA
  // ===================================================

  function test(
    text: string,
    filter = "",
    day = "",
  ) {
    return (
      text
        .toLowerCase()
        .includes(
          q.trim().toLowerCase(),
        ) &&

      (
        !f ||
        filter.split("|").includes(f)
      ) &&

      (
        !start ||
        day >= start
      ) &&

      (
        !end ||
        day <= end
      )
    );
  }

  return (
    <div
      className="listing"

      ref={panel}
    >
      <div className="between tools">
        <SearchBox
          value={q}

          set={Q}

          placeholder={placeholder}
        />

        <div className="row">
          {/* CLEAR BUTTON */}

          {(q || f || start || end) && (
            <button
              className="link"

              onClick={clear}
            >
              Clear
            </button>
          )}

          {/* FILTER BUTTON */}

          {!!filters.length && (
            <button
              className={
                "btn2 " +
                (f ? "selected" : "")
              }

              onClick={() =>
                O(
                  open === "filters"

                    ? ""

                    : "filters",
                )
              }
            >
              <ListFilter />

              {f || "Filters"}
            </button>
          )}

          {/* DATE FILTER BUTTON */}

          {dates && (
            <button
              className={
                "btn2 " +

                (
                  start || end

                    ? "selected"

                    : ""
                )
              }

              onClick={() =>
                O(
                  open === "dates"

                    ? ""

                    : "dates",
                )
              }
            >
              <CalendarDays />

              Date
            </button>
          )}

          {/* EXPORT BUTTON */}

          {download && (
            <button
              className="primary"

              onClick={() => {
                const rows = Array.from(
                  panel.current!.querySelectorAll(
                    ".shortRows > .tablewrap > table > tbody > tr:not(.expanded), .allRows > .tablewrap > table > tbody > tr:not(.expanded)",
                  ),
                )

                  .filter(
                    (r) =>
                      !r.querySelector(
                        ".empty",
                      ),
                  )

                  .map((r) =>
                    Array.from(
                      r.querySelectorAll("td"),
                    ).map(
                      (x) =>
                        x.textContent || "",
                    ),
                  );

                csv(
                  download.name,

                  [
                    download.head,

                    ...rows,
                  ],
                );
              }}
            >
              <Download />

              Export
            </button>
          )}

          {/* VIEW ALL BUTTON */}

          <button
            className="btn2"

            onClick={() =>
              O(
                open === "all"

                  ? ""

                  : "all",
              )
            }
          >
            {open === "all"

              ? "Show Less"

              : "View All Listed Items"}
          </button>
        </div>
      </div>

      {/* ===============================================
          FILTER OPTIONS
      =============================================== */}

      {open === "filters" && (
        <div className="row options">
          {[
            "",

            ...new Set(filters),
          ].map((x) => (
            <button
              className={
                f === x

                  ? "primary"

                  : "btn2"
              }

              key={x}

              onClick={() => {
                F(x);

                O("");
              }}
            >
              {x || "All"}
            </button>
          ))}
        </div>
      )}

      {/* ===============================================
          DATE OPTIONS
      =============================================== */}

      {open === "dates" && (
        <div className="row options">
          <label>
            From

            <input
              type="date"

              value={start}

              max={end}

              onChange={(e) =>
                S(e.target.value)
              }
            />
          </label>

          <label>
            To

            <input
              type="date"

              value={end}

              min={start}

              onChange={(e) =>
                E(e.target.value)
              }
            />
          </label>

          <button
            className="primary"

            onClick={() =>
              O("")
            }
          >
            Done
          </button>
        </div>
      )}

      {/* TABLE CONTENT */}

      <div
        className={
          open === "all"

            ? "allRows"

            : "shortRows"
        }
      >
        {children(test)}
      </div>
    </div>
  );
}

// =====================================================
// FORM FIELD SPECIFICATION
// =====================================================

export type Spec = [
  string,
  string,
  string?,
  string[]?,
];

// =====================================================
// FORM FIELD COMPONENT
// =====================================================

export function Field({
  spec,
  values,
  change,
}: {
  spec: Spec;

  values: Fields;

  change: (
    k: string,
    v: string,
  ) => void;
}) {
  const [
    key,

    label,

    type = "text",

    options,
  ] = spec;

  const optional =
    label.endsWith("?");

  const props = {
    name: key,

    value: values[key] || "",

    required: !optional,

    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement |
        HTMLSelectElement
      >,
    ) =>
      change(
        key,

        e.target.value,
      ),
  };

  return (
    <label>
      {label.replace("?", "")}

      {!optional && (
        <em>*</em>
      )}

      {options ? (
        <select {...props}>
          <option value="">
            Select {label.toLowerCase()}
          </option>

          {options.map((v) => (
            <option key={v}>
              {v}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...props}

          type={type}

          readOnly={
            type === "hidden"
          }

          pattern={
            key === "pin"

              ? "[0-9]{6}"

              : type === "tel"

                ? "[0-9]{10}"

                : undefined
          }

          maxLength={
            key === "pin"

              ? 6

              : type === "tel"

                ? 10

                : 150
          }

          placeholder={
            "Enter " +
            label
              .replace("?", "")
              .toLowerCase()
          }
        />
      )}
    </label>
  );
}

// =====================================================
// INDIAN STATES
// =====================================================

const states =
  "Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttarakhand|Uttar Pradesh|West Bengal|Delhi|Chandigarh|Jammu and Kashmir|Ladakh|Andaman and Nicobar Islands|Lakshadweep|Puducherry|Dadra and Nagar Haveli and Daman and Diu".split(
    "|",
  );

// =====================================================
// COMPANY / STORE ENTITY FORM
// =====================================================

export function EntityForm({
  initial,
  company,
  edit,
  back,
  submit,
}: {
  initial: Fields;

  company: boolean;

  edit: boolean;

  back: () => void;

  submit: (
    values: Fields,
  ) => string | void;
}) {
  const [v, set] =
    useState(initial);

  const [err, error] =
    useState("");

  const [busy, loading] =
    useState(false);

  const change = (
    k: string,
    val: string,
  ) =>
    set((prev) => ({
      ...prev,

      [k]: val,
    }));

  const title =
    company

      ? "Company"

      : "Store";

  // ===================================================
  // COMPANY FORM FIELDS
  // ===================================================

  const groups: [string, Spec[]][] = company

    ? [
        [
          "Company Information",

          [
            ["name", "Company Name"],

            ["code", "Company Code"],

            ["legal", "Legal Name?"],

            ["logo", "Upload Logo?"],
          ],
        ],

        [
          "Contact Information",

          [
            [
              "email",
              "Email Address",
              "email",
            ],

            [
              "phone",
              "Phone Number",
              "tel",
            ],
          ],
        ],

        [
          "Registration Details",

          [
            [
              "gst",
              "GST Number?",
            ],

            [
              "pan",
              "PAN Number?",
            ],
          ],
        ],

        [
          "Registered Address",

          [
            [
              "address",
              "Address",
            ],

            [
              "city",
              "City",
            ],

            [
              "state",
              "State",
            ],

            [
              "pin",
              "Pincode",
            ],

            [
              "country",

              "Country",

              "text",

              [
                "India",

                "United Arab Emirates",

                "Nepal",

                "Singapore",

                "United Kingdom",

                "United States",
              ],
            ],
          ],
        ],
      ]

    // =================================================
    // STORE FORM FIELDS
    // =================================================

    : [
        [
          "Store Information",

          [
            [
              "name",
              "Store Name",
            ],

            [
              "code",
              "Store Code",
            ],

            [
              "state",
              "State",
              "text",
              states,
            ],

            [
              "city",
              "City",
            ],

            [
              "pin",
              "Pin Code",
            ],

            [
              "address",
              "Full Address",
            ],

            [
              "type",

              "Type",

              "text",

              [
                "Warehouse",

                "Head Office",

                "Retail",

                "Franchise",
              ],
            ],

            [
              "gst",
              "GST Number?",
            ],
          ],
        ],

        [
          "Contact Information",

          [
            [
              "phone",
              "Phone Number",
              "tel",
            ],

            [
              "email",
              "Email Address",
              "email",
            ],
          ],
        ],
      ];

  // ===================================================
  // SAVE FORM
  // ===================================================

  function save(e: FormEvent) {
    e.preventDefault();

    const clean =
      Object.fromEntries(
        groups.flatMap(
          ([, fields]) =>
            fields.map(
              ([k]) => [
                k,

                (v[k] ?? "").trim(),
              ],
            ),
        ),
      );

    if (
      !clean.name ||
      !clean.code
    ) {
      return error(
        "Enter a name and code.",
      );
    }

    error(
      submit({
        ...clean,

        code:
          clean.code.toUpperCase(),
      }) || "",
    );
  }

  // ===================================================
  // RENDER FORM
  // ===================================================

  return (
    <form
      className="entity"

      onSubmit={save}
    >
      <h1>
        {edit

          ? "Edit"

          : "Add New"
        }

        {" "}

        {title}
      </h1>

      {groups.map(([label, fields]) => (
        <section
          className="box"

          key={label}
        >
          <h2>
            <i>
              <Building2 />
            </i>

            {label}
          </h2>

          <div
            className={
              "formgrid " +

              (
                label === "Registered Address"

                  ? "addressGrid"

                  : ""
              )
            }
          >
            {fields.map((spec) =>
              spec[0] === "logo" ? (
                <label key="logo">
                  Upload Logo

                  <input
                    type="file"

                    accept="image/png,image/jpeg,image/webp"

                    onChange={(e) => {
                      const file =
                        e.target.files?.[0];

                      if (!file) {
                        return;
                      }

                      if (
                        file.size > 500000 ||

                        ![
                          "image/png",

                          "image/jpeg",

                          "image/webp",
                        ].includes(file.type)
                      ) {
                        e.target.value = "";

                        return error(
                          "Use a PNG, JPG or WebP under 500 KB.",
                        );
                      }

                      const r =
                        new FileReader();

                      loading(true);

                      error("");

                      r.onload = () =>
                        change(
                          "logo",

                          String(r.result),
                        );

                      r.onloadend = () =>
                        loading(false);

                      r.onerror = () =>
                        error(
                          "Could not load image",
                        );

                      r.readAsDataURL(file);
                    }}
                  />
                </label>
              ) : (
                <Field
                  key={spec[0]}

                  spec={spec}

                  values={v}

                  change={change}
                />
              ),
            )}
          </div>
        </section>
      ))}

      {/* ERROR MESSAGE */}

      {err && (
        <p role="alert">
          {err}
        </p>
      )}

      {/* FORM ACTIONS */}

      <div className="between">
        <button
          className="btn2"

          type="button"

          onClick={back}
        >
          <ArrowLeft />

          Back to{" "}

          {company

            ? "Companies"

            : "Stores"}
        </button>

        <div className="row">
          <button
            className="btn2"

            type="button"

            onClick={back}
          >
            <X />

            Cancel
          </button>

          <button
            disabled={busy}

            className="primary"
          >
            <Check />

            {edit

              ? "Update"

              : "Create"}

            {" "}

            {title}
          </button>
        </div>
      </div>
    </form>
  );
}