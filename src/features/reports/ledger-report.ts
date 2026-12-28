import { TRANSFER_FEE } from "@/features/analytics/spending-report";
import type { LedgerHistoryItem } from "@/types";

export interface ReportCategory {
  /** TRANSFER_FEE for fees, empty for records without a category. */
  name: string;
  total: number;
  /** Part of its own side, income or expenses, from 0 to 1. */
  share: number;
}

export interface ReportEntry {
  item: LedgerHistoryItem;
  /** The account the money came into or left. */
  accountName: string;
  /** One of the two is always 0. */
  income: number;
  expense: number;
}

export interface LedgerReport {
  /** First and last day covered, yyyy-MM-dd. Empty when nothing is recorded. */
  start: string;
  end: string;
  income: number;
  expenses: number;
  /** Biggest first. */
  expenseCategories: ReportCategory[];
  incomeCategories: ReportCategory[];
  /** Oldest first. */
  entries: ReportEntry[];
}

interface ReportInput {
  items: LedgerHistoryItem[];
  /** Null for every account. */
  accountIds: string[] | null;
  /** yyyy-MM-dd; null leaves that side open. */
  start: string | null;
  end: string | null;
  today: string;
}

/**
 * Income and expenses for the PDF, with the same rules as Analytics and the
 * mobile app: moving money between accounts is neither, but its fees are an
 * expense, and records dated after today wait until their day comes.
 */
export function buildLedgerReport({ items, accountIds, start, end, today }: ReportInput): LedgerReport {
  const lastDay = end && end < today ? end : today;
  const includes = (accountId: string | null) => !accountIds || (accountId !== null && accountIds.includes(accountId));

  const entries: ReportEntry[] = [];
  for (const item of items) {
    if ((start && item.day < start) || item.day > lastDay) continue;
    if (item.type === "transfer") {
      // Each account pays its own fee, so a transfer can add two records.
      if (includes(item.accountId) && item.sourceFee > 0) {
        entries.push({ item, accountName: item.accountName, income: 0, expense: item.sourceFee });
      }
      if (includes(item.toAccountId) && item.destinationFee > 0) {
        entries.push({ item, accountName: item.toAccountName ?? "", income: 0, expense: item.destinationFee });
      }
    } else if (includes(item.accountId)) {
      const isIncome = item.type === "income";
      entries.push({ item, accountName: item.accountName, income: isIncome ? item.amount : 0, expense: isIncome ? 0 : item.amount });
    }
  }
  entries.sort((a, b) => a.item.day.localeCompare(b.item.day) || a.item.createdAt.localeCompare(b.item.createdAt));

  return {
    start: start ?? entries[0]?.item.day ?? "",
    end: entries.length > 0 || start ? lastDay : "",
    income: sum(entries.map((entry) => entry.income)),
    expenses: sum(entries.map((entry) => entry.expense)),
    expenseCategories: byCategory(entries, "expense"),
    incomeCategories: byCategory(entries, "income"),
    entries
  };
}

function byCategory(entries: ReportEntry[], side: "income" | "expense"): ReportCategory[] {
  const amounts = new Map<string, number[]>();
  for (const entry of entries) {
    if (entry[side] <= 0) continue;
    const name = entry.item.type === "transfer" ? TRANSFER_FEE : (entry.item.categoryName ?? "");
    amounts.set(name, [...(amounts.get(name) ?? []), entry[side]]);
  }
  const total = sum([...amounts.values()].flat());
  return [...amounts]
    .map(([name, values]) => ({ name, total: sum(values), share: sum(values) / total }))
    .sort((a, b) => b.total - a.total);
}

/** Adds in cents, so 0.1 + 0.2 stays 0.3. */
function sum(values: number[]) {
  return values.reduce((total, value) => total + Math.round(value * 100), 0) / 100;
}
