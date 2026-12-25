import { describe, expect, it } from "vitest";
import { readBackupRows, readBackupSettings } from "@/services/json-backup-service";

describe("backups", () => {
  it("reads settings written by the mobile app", () => {
    expect(readBackupSettings({ themeMode: "ThemeMode.dark", dailyReminderTime: "20:0", selectedCurrencyCode: "???" })).toMatchObject({
      themeMode: "dark",
      reminderTime: "20:00",
      currencyCode: undefined
    });
  });

  it("keeps records whose account or category was deleted", () => {
    const rows = readBackupRows(
      {
        version: 1,
        createdAt: "",
        transactions: [{ id: "t1", accountId: "old", categoryId: "gone", type: "expense", amount: 12.5, date: "2026-12-01" }]
      },
      { accounts: new Set(["cash"]), categories: new Set() },
      "now"
    );
    expect(rows.accounts).toMatchObject([{ id: "old", deleted_at: "now" }]);
    expect(rows.transactions).toMatchObject([{ id: "t1", account_id: "old", category_id: null, amount_minor: 1250 }]);
  });
});
