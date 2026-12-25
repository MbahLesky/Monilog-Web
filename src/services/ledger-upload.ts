import { dbFor } from "@/lib/db";
import type { LedgerRow, LedgerTable } from "@/lib/guest-db";

const BATCH_SIZE = 500;

// Records point to accounts and categories, so those go first.
const UPLOAD_ORDER = [
  "accounts",
  "categories",
  "transactions",
  "transfers",
  "budgets",
  "recurring_transactions"
] as const satisfies readonly LedgerTable[];

export type LedgerRows = Partial<Record<(typeof UPLOAD_ORDER)[number], LedgerRow[]>>;

/** Adds rows to a person's ledger. A row whose id already exists is replaced. */
export async function uploadLedgerRows(userId: string, rows: LedgerRows) {
  const client = dbFor(userId);
  if (!client) throw new Error("Please sign in.");

  const updatedAt = new Date().toISOString();
  for (const table of UPLOAD_ORDER) {
    const owned = (rows[table] ?? []).map((row) => ({ ...row, user_id: userId, updated_at: updatedAt }));
    for (let start = 0; start < owned.length; start += BATCH_SIZE) {
      const { error } = await client.from(table).upsert(owned.slice(start, start + BATCH_SIZE));
      if (error) throw error;
    }
  }
}
