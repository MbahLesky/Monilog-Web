import { addDays, differenceInCalendarDays, endOfMonth, getDaysInMonth, startOfDay } from "date-fns";
import type { LedgerHistoryItem } from "@/types";
import { toDateInputValue } from "@/utils/date-utils";

export type ReportPeriod = "week" | "month" | "year" | "custom";

/** Transfers have no category: their fees are listed under this one. */
export const TRANSFER_FEE = "transfer-fee";

export interface CategorySpending {
  name: string;
  total: number;
  /** Spent on it over the range before. */
  previous: number;
  /** Part of all spending, from 0 to 1. */
  share: number;
  iconKey: string | null;
  /** Newest first. */
  entries: LedgerHistoryItem[];
}

export interface SpendingBar {
  start: Date;
  end: Date;
  total: number;
}

export interface SpendingReport {
  period: ReportPeriod;
  start: Date;
  /** Last day of the whole range, which can be in the future. */
  end: Date;
  spent: number;
  received: number;
  /** Spent over the same number of days one period earlier. */
  previousSpent: number;
  averagePerDay: number;
  /** Likely total by [end]; null when it is too early to tell, or over. */
  estimate: number | null;
  bars: SpendingBar[];
  /** Biggest first. */
  categories: CategorySpending[];
}

interface ReportInput {
  period: ReportPeriod;
  now: Date;
  /** Newest first. */
  items: LedgerHistoryItem[];
  accountId?: string | null;
  customStart?: Date;
  customEnd?: Date;
}

/**
 * Adds up spending for [period] around [now], with the same rules as the mobile
 * app. Transfers aren't spending, but their fees are. Records dated after today
 * are left out until their day comes.
 */
export function buildSpendingReport(input: ReportInput): SpendingReport {
  const { period, accountId } = input;
  const today = startOfDay(input.now);
  const { start, end } = periodRange(input, today);
  const lastCounted = end > today ? today : end;
  const elapsedDays = Math.max(1, differenceInCalendarDays(lastCounted, start) + 1);
  const previous = previousRange(period, start, lastCounted, elapsedDays);

  let spent = 0;
  let received = 0;
  let previousSpent = 0;
  const categories = new Map<string, CategorySpending>();
  const previousTotals = new Map<string, number>();
  const spending: Array<{ day: string; amount: number }> = [];

  for (const item of input.items) {
    const isNow = isWithin(item.day, start, lastCounted);
    if (item.type === "income") {
      if (isNow && (!accountId || item.accountId === accountId)) received += item.amount;
      continue;
    }

    const amount = costFor(item, accountId);
    if (amount <= 0) continue;
    const name = item.type === "transfer" ? TRANSFER_FEE : (item.categoryName ?? "");

    if (isNow) {
      spent += amount;
      spending.push({ day: item.day, amount });
      const category = categories.get(name) ?? {
        name,
        total: 0,
        previous: 0,
        share: 0,
        iconKey: item.categoryIconKey,
        entries: []
      };
      category.total += amount;
      category.entries.push(item);
      categories.set(name, category);
    } else if (isWithin(item.day, previous.start, previous.end)) {
      previousSpent += amount;
      previousTotals.set(name, (previousTotals.get(name) ?? 0) + amount);
    }
  }

  const averagePerDay = spent / elapsedDays;
  const enoughDays = { week: 2, month: 5, year: 30, custom: Infinity }[period];

  return {
    period,
    start,
    end,
    spent,
    received,
    previousSpent,
    averagePerDay,
    estimate:
      elapsedDays >= enoughDays && spent > 0 && lastCounted < end
        ? averagePerDay * (differenceInCalendarDays(end, start) + 1)
        : null,
    bars: barRanges(period, start, end, lastCounted).map((bar) => ({
      ...bar,
      total: spending
        .filter((entry) => isWithin(entry.day, bar.start, bar.end))
        .reduce((total, entry) => total + entry.amount, 0)
    })),
    categories: [...categories.values()]
      .map((category) => ({
        ...category,
        previous: previousTotals.get(category.name) ?? 0,
        share: category.total / spent
      }))
      .sort((a, b) => b.total - a.total)
  };
}

/** With nothing to compare to, "more than last month" would mislead. */
export function canCompare(report: SpendingReport) {
  return report.previousSpent > 0;
}

/** The category that grew the most since the previous range, if any. */
export function biggestIncrease(report: SpendingReport): CategorySpending | null {
  let biggest: CategorySpending | null = null;
  for (const category of report.categories) {
    const change = category.total - category.previous;
    if (category.previous > 0 && change > (biggest ? biggest.total - biggest.previous : 0)) {
      biggest = category;
    }
  }
  return biggest;
}

/** What an entry cost, counting only the chosen account's side of a transfer. */
function costFor(item: LedgerHistoryItem, accountId?: string | null) {
  const isFrom = !accountId || item.accountId === accountId;
  if (item.type === "expense") return isFrom ? item.amount : 0;
  const isTo = !accountId || item.toAccountId === accountId;
  return (isFrom ? item.sourceFee : 0) + (isTo ? item.destinationFee : 0);
}

function periodRange({ period, customStart, customEnd }: ReportInput, today: Date) {
  switch (period) {
    case "week": {
      const start = addDays(today, -((today.getDay() + 6) % 7));
      return { start, end: addDays(start, 6) };
    }
    case "month":
      return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: startOfDay(endOfMonth(today)) };
    case "year":
      return { start: new Date(today.getFullYear(), 0, 1), end: new Date(today.getFullYear(), 11, 31) };
    case "custom":
      return { start: startOfDay(customStart ?? today), end: startOfDay(customEnd ?? today) };
  }
}

function previousRange(period: ReportPeriod, start: Date, lastCounted: Date, elapsedDays: number) {
  switch (period) {
    case "week":
      return { start: addDays(start, -7), end: addDays(lastCounted, -7) };
    case "month":
      return {
        start: new Date(start.getFullYear(), start.getMonth() - 1, 1),
        end: clampedDate(start.getFullYear(), start.getMonth() - 1, lastCounted.getDate())
      };
    case "year":
      return {
        start: new Date(start.getFullYear() - 1, 0, 1),
        end: clampedDate(start.getFullYear() - 1, lastCounted.getMonth(), lastCounted.getDate())
      };
    case "custom":
      return { start: addDays(start, -elapsedDays), end: addDays(start, -1) };
  }
}

function barRanges(period: ReportPeriod, start: Date, end: Date, lastCounted: Date) {
  const days = differenceInCalendarDays(end, start) + 1;
  // The month stops at today: 1–7, 8–14, 15–21, 22–28 and the rest.
  const last = period === "month" ? lastCounted : end;

  let next: (date: Date) => Date;
  if (period === "week" || (period === "custom" && days <= 7)) {
    next = (date) => addDays(date, 1);
  } else if (period === "month" || (period === "custom" && days <= 62)) {
    next = (date) => addDays(date, 7);
  } else if (period === "year" || days <= 366) {
    next = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 1);
  } else {
    next = (date) => new Date(date.getFullYear() + 1, 0, 1);
  }

  const ranges: Array<{ start: Date; end: Date }> = [];
  for (let from = start; from <= last; from = next(from)) {
    const to = addDays(next(from), -1);
    ranges.push({ start: from, end: to < last ? to : last });
  }
  return ranges;
}

function isWithin(day: string, from: Date, to: Date) {
  return day >= toDateInputValue(from) && day <= toDateInputValue(to);
}

/** 31 March, one month earlier, is 28 or 29 February. */
function clampedDate(year: number, month: number, day: number) {
  return new Date(year, month, Math.min(day, getDaysInMonth(new Date(year, month, 1))));
}
