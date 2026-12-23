import { describe, expect, it } from "vitest";
import { defaultHistoryFilters, filterHistory } from "@/db/repositories/history-repository";
import type { HistoryFilters, LedgerHistoryItem } from "@/types";

function item(id: string, extra: Partial<LedgerHistoryItem>): LedgerHistoryItem {
  return {
    id,
    type: "expense",
    amount: 100,
    sourceFee: 0,
    destinationFee: 0,
    description: "",
    day: "2026-12-10",
    createdAt: "",
    categoryId: "food",
    categoryName: "Food",
    categoryIconKey: null,
    accountId: "cash",
    accountName: "Cash",
    toAccountId: null,
    toAccountName: null,
    ...extra
  };
}

const items = [
  item("lunch", { description: "Lunch with Awa", day: "2026-12-23" }),
  item("rent", { categoryId: "bills", categoryName: "Bills", accountId: "bank", accountName: "Bank" }),
  item("move", { type: "transfer", categoryId: null, categoryName: null, toAccountId: "bank", toAccountName: "Bank" })
];

function find(filters: Partial<HistoryFilters>) {
  return filterHistory(items, { ...defaultHistoryFilters, ...filters }, new Date(2026, 11, 23)).map(({ id }) => id);
}

describe("filterHistory", () => {
  it("shows everything by default", () => expect(find({})).toEqual(["lunch", "rent", "move"]));
  it("searches notes, categories and accounts", () => {
    expect(find({ query: "awa" })).toEqual(["lunch"]);
    expect(find({ query: "bills" })).toEqual(["rent"]);
  });
  it("finds both sides of a transfer", () => expect(find({ accountId: "bank" })).toEqual(["rent", "move"]));
  it("filters by type and date", () => {
    expect(find({ type: "transfer" })).toEqual(["move"]);
    expect(find({ range: "today" })).toEqual(["lunch"]);
    expect(find({ range: "custom", startDate: "2026-12-01", endDate: "2026-12-10" })).toEqual(["rent", "move"]);
  });
});
