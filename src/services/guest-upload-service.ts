import { dbFor } from "@/lib/db";
import { readGuestTable, type LedgerRow } from "@/lib/guest-db";
import { uploadLedgerRows } from "@/services/ledger-upload";

const isActive = (row: LedgerRow) => !row.deleted_at;

export function hasGuestRecords() {
  return (
    readGuestTable("transactions").some(isActive) || readGuestTable("transfers").some(isActive)
  );
}

function withoutLocalColumns(row: LedgerRow, columns: string[]) {
  return Object.fromEntries(Object.entries(row).filter(([key]) => !columns.includes(key)));
}

/**
 * Copies what was recorded without an account into a real one. A new account
 * also takes the guest's settings and balances ([withSettings]); an account in
 * use keeps its own and only gains the records and any extra accounts,
 * categories and budgets they need.
 */
export async function uploadGuestData(userId: string, { withSettings }: { withSettings: boolean }) {
  const client = dbFor(userId);
  if (!client) throw new Error("Please sign in.");

  const known = { accounts: new Set<unknown>(), categories: new Set<unknown>(), budgets: new Set<unknown>() };
  if (!withSettings) {
    for (const table of ["accounts", "categories"] as const) {
      const { data, error } = await client.from(table).select("id").eq("user_id", userId);
      if (error) throw error;
      for (const row of data ?? []) known[table].add(row.id);
    }
    const { data, error } = await client.from("budgets").select("category_id").eq("user_id", userId);
    if (error) throw error;
    for (const row of data ?? []) known.budgets.add(row.category_id);
  }

  await uploadLedgerRows(userId, {
    // Deleted accounts still have records, so they are uploaded as deleted.
    accounts: readGuestTable("accounts").filter((row) => !known.accounts.has(row.id)),
    categories: readGuestTable("categories").filter((row) => !known.categories.has(row.id)),
    transactions: readGuestTable("transactions").filter(isActive),
    transfers: readGuestTable("transfers").filter(isActive),
    // These two tables have no deleted_at column on the server.
    budgets: readGuestTable("budgets")
      .filter((row) => !known.budgets.has(row.category_id))
      .map((row) => withoutLocalColumns(row, ["deleted_at"])),
    recurring_transactions: readGuestTable("recurring_transactions").map((row) =>
      withoutLocalColumns(row, ["deleted_at"])
    )
  });

  if (withSettings) {
    const profile = readGuestTable("profiles")[0];
    if (profile) {
      const { error } = await client
        .from("profiles")
        .update({
          ...withoutLocalColumns(profile, ["id", "created_at", "deleted_at"]),
          updated_at: new Date().toISOString()
        })
        .eq("id", userId);
      if (error) throw error;
    }
  }
}
