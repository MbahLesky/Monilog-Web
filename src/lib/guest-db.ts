import type { SupabaseClient } from "@supabase/supabase-js";

/** Owner id of everything recorded without an account. Lives only in this browser. */
export const GUEST_USER_ID = "guest";

const STORAGE_PREFIX = "moniilog_guest_";
const GUEST_FLAG = "moniilog_guest_mode";

export type LedgerRow = Record<string, unknown>;

export const GUEST_TABLES = [
  "profiles",
  "accounts",
  "categories",
  "transactions",
  "transfers",
  "budgets",
  "recurring_transactions"
] as const;

export type LedgerTable = (typeof GUEST_TABLES)[number];

export function readGuestTable(table: string): LedgerRow[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + table);
    return raw ? (JSON.parse(raw) as LedgerRow[]) : [];
  } catch {
    return [];
  }
}

function writeGuestTable(table: string, rows: LedgerRow[]) {
  localStorage.setItem(STORAGE_PREFIX + table, JSON.stringify(rows));
}

export function clearGuestData() {
  for (const table of GUEST_TABLES) {
    localStorage.removeItem(STORAGE_PREFIX + table);
  }
}

/** Forgets what a guest recorded, but not their name, currency and other choices. */
export function resetGuestRecords() {
  for (const table of GUEST_TABLES) {
    if (table !== "profiles") localStorage.removeItem(STORAGE_PREFIX + table);
  }
}

export function isGuestModeSaved() {
  try {
    return localStorage.getItem(GUEST_FLAG) === "true";
  } catch {
    return false;
  }
}

export function saveGuestMode(enabled: boolean) {
  try {
    if (enabled) {
      localStorage.setItem(GUEST_FLAG, "true");
    } else {
      localStorage.removeItem(GUEST_FLAG);
    }
  } catch {
    // Private browsing without storage: guest mode lasts until the page closes.
  }
}

interface GuestResult {
  data: unknown;
  error: Error | null;
}

type Action = "select" | "insert" | "upsert" | "update" | "delete";

/**
 * The part of the Supabase query builder the repositories use, kept in
 * localStorage. It lets people use the app without an account through the very
 * same code as everyone else.
 */
class GuestQuery implements PromiseLike<GuestResult> {
  private action: Action = "select";
  private payload: LedgerRow[] = [];
  private filters: Array<(row: LedgerRow) => boolean> = [];
  private sort: { column: string; ascending: boolean } | null = null;
  private single = false;

  constructor(private readonly table: string) {}

  select() {
    return this;
  }

  insert(rows: LedgerRow | LedgerRow[]) {
    return this.write("insert", rows);
  }

  upsert(rows: LedgerRow | LedgerRow[]) {
    return this.write("upsert", rows);
  }

  update(values: LedgerRow) {
    return this.write("update", values);
  }

  delete() {
    this.action = "delete";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push((row) => row[column] === value);
    return this;
  }

  is(column: string, value: null) {
    this.filters.push((row) => (row[column] ?? null) === value);
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.sort = { column, ascending: options?.ascending ?? true };
    return this;
  }

  maybeSingle() {
    this.single = true;
    return this;
  }

  then<A = GuestResult, B = never>(
    onFulfilled?: ((value: GuestResult) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): Promise<A | B> {
    return Promise.resolve(this.run()).then(onFulfilled, onRejected);
  }

  private write(action: Action, rows: LedgerRow | LedgerRow[]) {
    this.action = action;
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }

  private matches(row: LedgerRow) {
    return this.filters.every((filter) => filter(row));
  }

  private run(): GuestResult {
    const rows = readGuestTable(this.table);

    try {
      switch (this.action) {
        case "select": {
          const found = rows.filter((row) => this.matches(row));
          if (this.sort) {
            const { column, ascending } = this.sort;
            const direction = ascending ? 1 : -1;
            found.sort((a, b) => compare(a[column], b[column]) * direction);
          }
          return { data: this.single ? (found[0] ?? null) : found, error: null };
        }
        case "insert":
        case "upsert": {
          const now = new Date().toISOString();
          for (const row of this.payload) {
            const index = rows.findIndex((existing) => existing.id === row.id);
            if (index === -1) {
              rows.push({ created_at: now, deleted_at: null, ...row });
            } else if (this.action === "insert") {
              throw new Error("This record already exists.");
            } else {
              rows[index] = { ...rows[index], ...row };
            }
          }
          writeGuestTable(this.table, rows);
          return { data: null, error: null };
        }
        case "update":
          writeGuestTable(
            this.table,
            rows.map((row) => (this.matches(row) ? { ...row, ...this.payload[0] } : row))
          );
          return { data: null, error: null };
        case "delete":
          writeGuestTable(
            this.table,
            rows.filter((row) => !this.matches(row))
          );
          return { data: null, error: null };
      }
    } catch (error) {
      return { data: null, error: error instanceof Error ? error : new Error(String(error)) };
    }
  }
}

function compare(a: unknown, b: unknown) {
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  const left = typeof a === "string" ? a : "";
  const right = typeof b === "string" ? b : "";
  return left < right ? -1 : left > right ? 1 : 0;
}

export const guestDb = {
  from: (table: string) => new GuestQuery(table)
} as unknown as SupabaseClient;
