import { describe, expect, it } from "vitest";
import {
  TRANSFER_FEE,
  biggestIncrease,
  buildSpendingReport,
  type ReportPeriod
} from "@/features/analytics/spending-report";
import type { LedgerHistoryItem } from "@/types";

// A Friday.
const now = new Date(2026, 6, 10, 15);

function entry(amount: number, day: string, extra: Partial<LedgerHistoryItem> = {}): LedgerHistoryItem {
  return {
    id: `${amount}-${day}`,
    type: "expense",
    amount,
    sourceFee: 0,
    destinationFee: 0,
    description: "",
    day,
    createdAt: day,
    categoryId: "food",
    categoryName: "Food",
    categoryIconKey: "food",
    accountId: "cash",
    accountName: "Cash",
    toAccountId: null,
    toAccountName: null,
    ...extra
  };
}

function report(period: ReportPeriod, items: LedgerHistoryItem[], extra = {}) {
  return buildSpendingReport({ period, now, items, ...extra });
}

// The same cases as the mobile app's spending_report_builder_test.dart.
describe("buildSpendingReport", () => {
  it("compares the month with the same days of last month", () => {
    const result = report("month", [
      entry(300, "2026-07-02"),
      entry(200, "2026-07-10"),
      entry(400, "2026-06-10"),
      entry(999, "2026-06-11"),
      entry(999, "2026-07-11")
    ]);
    expect(result.spent).toBe(500);
    expect(result.previousSpent).toBe(400);
    expect(result.averagePerDay).toBe(50);
    expect(result.estimate).toBe(50 * 31);
    expect(result.bars.map((bar) => bar.total)).toEqual([300, 200]);
    expect(result.bars[1].end).toEqual(new Date(2026, 6, 10));
  });

  it("handles months of different lengths", () => {
    const result = report("month", [entry(50, "2026-02-28"), entry(70, "2026-03-01")], {
      now: new Date(2026, 2, 31)
    });
    expect(result.previousSpent).toBe(50);
    expect(result.estimate).toBeNull();
    expect(result.bars).toHaveLength(5);
  });

  it("does not estimate from the first days of a month", () => {
    expect(report("month", [entry(50, "2026-07-01")], { now: new Date(2026, 6, 4) }).estimate).toBeNull();
  });

  it("starts weeks on Monday and shows seven days", () => {
    const result = report("week", [
      entry(10, "2026-07-06"),
      entry(20, "2026-07-05"),
      entry(40, "2026-07-04"),
      entry(80, "2026-07-03")
    ]);
    expect(result.start).toEqual(new Date(2026, 6, 6));
    expect(result.spent).toBe(10);
    expect(result.previousSpent).toBe(80);
    expect(result.bars).toHaveLength(7);
  });

  it("shows twelve months for a year", () => {
    const result = report("year", [entry(10, "2026-01-01"), entry(20, "2026-07-01")]);
    expect(result.bars).toHaveLength(12);
    expect(result.bars[6].total).toBe(20);
  });

  it("compares custom dates with the days just before", () => {
    const result = report("custom", [entry(10, "2026-06-10"), entry(30, "2026-06-07")], {
      customStart: new Date(2026, 5, 10),
      customEnd: new Date(2026, 5, 12)
    });
    expect(result.spent).toBe(10);
    expect(result.previousSpent).toBe(30);
    expect(result.estimate).toBeNull();
    expect(result.bars).toHaveLength(3);
  });

  it("covers every month of a long custom range once", () => {
    const { bars } = report("custom", [], { customStart: new Date(2026, 0, 20), customEnd: new Date(2026, 4, 5) });
    expect(bars).toHaveLength(5);
    expect(bars[0].end).toEqual(new Date(2026, 0, 31));
    expect(bars[4].end).toEqual(new Date(2026, 4, 5));
  });

  it("ranks categories and finds the one that grew most", () => {
    const result = report("month", [
      entry(600, "2026-07-02", { categoryName: "Rent" }),
      entry(400, "2026-07-03"),
      entry(600, "2026-06-02", { categoryName: "Rent" }),
      entry(100, "2026-06-03"),
      entry(900, "2026-07-04", { type: "income" })
    ]);
    expect(result.received).toBe(900);
    expect(result.categories.map((category) => category.name)).toEqual(["Rent", "Food"]);
    expect(result.categories[0].share).toBe(0.6);
    expect(biggestIncrease(result)).toMatchObject({ name: "Food", total: 400, previous: 100 });
  });

  it("counts transfer fees, not transfers, for the chosen account", () => {
    const transfer = entry(5000, "2026-07-02", {
      type: "transfer",
      sourceFee: 100,
      destinationFee: 40,
      categoryName: null,
      toAccountId: "bank"
    });
    const spent = (accountId: string | null) => report("month", [transfer], { accountId }).spent;
    expect(spent(null)).toBe(140);
    expect(spent("cash")).toBe(100);
    expect(spent("bank")).toBe(40);
    expect(spent("other")).toBe(0);
    expect(report("month", [transfer]).categories[0].name).toBe(TRANSFER_FEE);
  });
});
