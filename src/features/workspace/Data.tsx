"use client";

import {
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";

import type { ZodType } from "zod";

import { protectedRequest } from "@/features/auth/session";

import { ApiError } from "@/lib/ims-http";

import s from "@/components/workspace/ui";

// =====================================================
// DATA FETCHING WITH OPTIONAL AUTO REFRESH
// =====================================================

export function Data<T>({
  path,
  schema,
  children,
  refreshMs = 0,
}: {
  path: string;
  schema: ZodType<T>;

  children: (
    value: T,
    reload: () => void
  ) => ReactNode;

  refreshMs?: number;
}) {
  const [version, setVersion] = useState(0);

  const [result, setResult] = useState<{
    path: string;
    version: number;
    value?: T;
    error?: string;
  }>();

  const reload = () =>
    setVersion((x) => x + 1);

  useEffect(() => {
    const controller = new AbortController();

    let timer:
      | ReturnType<typeof setTimeout>
      | undefined;

    async function load() {
      try {
        const raw = await protectedRequest(path, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const parsed = schema.safeParse(raw);

        setResult(
          parsed.success
            ? {
                path,
                version,
                value: parsed.data,
              }
            : {
                path,
                version,
                error: "Unexpected API response.",
              }
        );
      } catch (e) {
        if (!controller.signal.aborted) {
          setResult({
            path,
            version,
            error:
              e instanceof ApiError
                ? e.message
                : "Could not load records.",
          });
        }
      } finally {
        // AUTO REFRESH ONLY WHEN ENABLED

        if (
          !controller.signal.aborted &&
          refreshMs > 0
        ) {
          timer = setTimeout(
            load,
            refreshMs
          );
        }
      }
    }

    void load();

    // CLEANUP ON PAGE CHANGE

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    path,
    schema,
    version,
    refreshMs,
  ]);

  if (
    result?.path !== path ||
    result.version !== version
  ) {
    return (
      <p role="status">
        Loading records…
      </p>
    );
  }

  if (result.value === undefined) {
    return (
      <div role="alert">
        {result.error}

        <button
          className={s.outline}
          onClick={reload}
        >
          Retry
        </button>
      </div>
    );
  }

  return children(
    result.value,
    reload
  );
}

// =====================================================
// SAVE FORM
// =====================================================

export function SaveForm({
  submit,
  label,
  children,
}: {
  submit: (
    form: HTMLFormElement
  ) => Promise<void>;

  label: string;

  children: ReactNode;
}) {
  const lock = useRef(false);

  const [busy, setBusy] = useState(false);

  const [error, report] = useState("");

  return (
    <form
      className={s.form}
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();

        if (lock.current) return;

        lock.current = true;

        setBusy(true);

        report("");

        try {
          await submit(e.currentTarget);
        } catch (e) {
          report(
            e instanceof Error
              ? e.message
              : "Save failed."
          );
        } finally {
          lock.current = false;

          setBusy(false);
        }
      }}
    >
      <fieldset
        disabled={busy}
        className="grid min-w-0 gap-4"
      >
        {children}
      </fieldset>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-danger"
        >
          {error}
        </p>
      )}

      <button
        className={s.primary}
        disabled={busy}
      >
        {busy ? "Saving…" : label}
      </button>
    </form>
  );
}

// =====================================================
// COMMON FORM FIELDS
// =====================================================

export function Fields({
  names,
  required = [],
  initial = {},
}: {
  names: string[];

  required?: string[];

  initial?: Record<string, unknown>;
}) {
  return (
    <>
      {names.map((key) => {
        const date =
          key === "joining_date" ||
          key === "date_of_birth";

        const value = String(
          initial[key] ?? ""
        );

        return (
          <label key={key}>
            {key
              .replaceAll("_", " ")
              .replace(
                /^./,
                (c) => c.toUpperCase()
              )}

            {required.includes(key)
              ? " *"
              : ""}

            <input
              name={key}

              defaultValue={
                date
                  ? value.slice(0, 10)
                  : value
              }

              type={
                date
                  ? "date"
                  : key === "password"
                  ? "password"
                  : key === "email"
                  ? "email"
                  : "text"
              }

              autoComplete={
                key === "password"
                  ? "new-password"
                  : "off"
              }

              max={
                key === "date_of_birth"
                  ? new Date().toLocaleDateString(
                      "sv-SE"
                    )
                  : undefined
              }

              pattern={
                key === "pan_number"
                  ? "[A-Za-z]{5}[0-9]{4}[A-Za-z]"
                  : key === "aadhaar_last4"
                  ? "[0-9]{4}"
                  : required.includes(key)
                  ? ".*\\S.*"
                  : undefined
              }

              maxLength={
                key === "aadhaar_last4"
                  ? 4
                  : key === "pan_number"
                  ? 10
                  : 256
              }

              required={
                required.includes(key)
              }
            />
          </label>
        );
      })}
    </>
  );
}