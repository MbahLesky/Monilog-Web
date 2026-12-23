import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays
} from "date-fns";

export function nowIso() {
  return new Date().toISOString();
}

export function formatShortDate(date: string) {
  return format(parseISO(date), "MMM d, yyyy");
}

export function formatMonthLabel(date: string) {
  return format(parseISO(date), "MMM yyyy");
}

export function toDateInputValue(date = new Date()) {
  return format(date, "yyyy-MM-dd");
}

/**
 * The calendar day of a stored timestamp. The web saves plain dates, which come
 * back as midnight UTC; the mobile app saves a moment, which is read locally.
 */
export function toLedgerDay(value: string) {
  if (/^\d{4}-\d{2}-\d{2}([T ]00:00:00(\.0+)?(Z|\+00(:?00)?)?)?$/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : toDateInputValue(date);
}

/** Newest day first, then the latest recorded first within the day. */
export function newestFirst(
  a: { day: string; createdAt: string },
  b: { day: string; createdAt: string }
) {
  return b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt);
}

export function getRangeBounds(range: "today" | "7d" | "30d" | "month" | "week") {
  const today = new Date();

  if (range === "today") {
    return {
      start: startOfDay(today),
      end: endOfDay(today)
    };
  }

  if (range === "7d") {
    return {
      start: startOfDay(subDays(today, 6)),
      end: endOfDay(today)
    };
  }

  if (range === "30d") {
    return {
      start: startOfDay(subDays(today, 29)),
      end: endOfDay(today)
    };
  }

  if (range === "week") {
    return {
      start: startOfWeek(today, { weekStartsOn: 1 }),
      end: endOfWeek(today, { weekStartsOn: 1 })
    };
  }

  return {
    start: startOfMonth(today),
    end: endOfMonth(today)
  };
}

