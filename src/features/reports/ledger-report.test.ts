import { describe, expect, it } from "vitest";
import { buildLedgerReport } from "@/features/reports/ledger-report";
import { buildReportPdf } from "@/features/reports/report-pdf";
import { textWidth, toPdfText, wrapText } from "@/features/reports/pdf-document";
import type { LedgerHistoryItem } from "@/types";

let nextId = 0;
function item(values: Partial<LedgerHistoryItem>): LedgerHistoryItem {
  const id = String(nextId++);
  return {
    id,
    type: "expense",
    amount: 100,
    sourceFee: 0,
    destinationFee: 0,
    description: "",
    day: "2026-12-10",
    createdAt: `2026-12-10T10:00:${id.padStart(2, "0")}Z`,
    categoryId: "food",
    categoryName: "Food",
    categoryIconKey: null,
    accountId: "cash",
    accountName: "Cash",
    toAccountId: null,
    toAccountName: null,
    ...values
  };
}

const transfer = item({
  type: "transfer",
  amount: 5000,
  sourceFee: 50,
  destinationFee: 20,
  categoryId: null,
  categoryName: null,
  toAccountId: "momo",
  toAccountName: "MTN MoMo"
});

const everything = { accountIds: null, start: null, end: null, today: "2026-12-28" };

describe("buildLedgerReport", () => {
  it("adds up both sides by category, oldest record first", () => {
    const report = buildLedgerReport({
      ...everything,
      items: [
        item({ amount: 300, day: "2026-12-20" }),
        item({ amount: 100, categoryName: "Transport" }),
        item({ type: "income", amount: 1000, categoryName: "Salary", day: "2026-12-01" })
      ]
    });
    expect(report).toMatchObject({ income: 1000, expenses: 400, start: "2026-12-01", end: "2026-12-28" });
    expect(report.expenseCategories).toEqual([
      { name: "Food", total: 300, share: 0.75 },
      { name: "Transport", total: 100, share: 0.25 }
    ]);
    expect(report.entries.map((entry) => entry.item.day)).toEqual(["2026-12-01", "2026-12-10", "2026-12-20"]);
  });

  it("counts a transfer's fees only, for the account that paid them", () => {
    expect(buildLedgerReport({ ...everything, items: [transfer] })).toMatchObject({ income: 0, expenses: 70 });
    const momo = buildLedgerReport({ ...everything, accountIds: ["momo"], items: [transfer] });
    expect(momo.expenses).toBe(20);
    expect(momo.entries.map((entry) => entry.accountName)).toEqual(["MTN MoMo"]);
    expect(buildLedgerReport({ ...everything, accountIds: ["bank"], items: [transfer] }).entries).toEqual([]);
  });

  it("keeps the first and last day, and leaves out the days around them and the future", () => {
    const days = ["2026-11-30", "2026-12-01", "2026-12-28", "2026-12-29"].map((day) => item({ day }));
    const report = buildLedgerReport({ ...everything, items: days, start: "2026-12-01", end: "2026-12-31" });
    expect(report.entries.map((entry) => entry.item.day)).toEqual(["2026-12-01", "2026-12-28"]);
    expect(report.end).toBe("2026-12-28");
  });

  it("combines several chosen accounts", () => {
    const items = ["cash", "momo", "bank"].map((accountId) => item({ accountId }));
    expect(buildLedgerReport({ ...everything, items, accountIds: ["cash", "bank"] }).expenses).toBe(200);
  });

  it("doesn't pick up rounding errors", () => {
    expect(buildLedgerReport({ ...everything, items: [item({ amount: 0.1 }), item({ amount: 0.2 })] }).expenses).toBe(0.3);
  });
});

describe("PDF text", () => {
  it("keeps French accents, and drops only what the font can't write", () => {
    expect(toPdfText("Épicerie à Noël, œuf 😀 €5")).toBe("Épicerie à Noël, \x9cuf \x805");
    expect(toPdfText("Ŋgɔ́ → ₦")).toBe("Ngo > NGN");
  });

  it("wraps long notes to the column and marks what is cut", () => {
    const style = { size: 8.5 };
    const lines = wrapText("a note that goes on ".repeat(20) + "x".repeat(200), 120, 3, style);
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith("…")).toBe(true);
    expect(lines.every((line) => textWidth(line, style) <= 120)).toBe(true);
    expect(wrapText("x".repeat(60), 120, 5, style).join("")).toBe("x".repeat(60));
  });
});

describe("buildReportPdf", () => {
  it("writes a valid file whose offsets match", () => {
    const report = buildLedgerReport({
      ...everything,
      items: [transfer, ...Array.from({ length: 90 }, () => item({ description: "Marché (légumes)" }))]
    });
    const bytes = buildReportPdf({
      report,
      name: "Zoé",
      accountNames: null,
      currencyCode: "XAF",
      createdOn: new Date(2026, 11, 28)
    });
    const file = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    const xref = Number(/startxref\n(\d+)/.exec(file)![1]);
    expect(file.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...file.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
    offsets.forEach((offset, index) => expect(file.startsWith(`${index + 1} 0 obj`, offset)).toBe(true));
    expect(file).toContain("(Marché \\(légumes\\))");
  });
});
