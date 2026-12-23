import type { LedgerEntryType } from "@/types/common";

/** A transaction or a transfer, ready to list. */
export interface LedgerHistoryItem {
  id: string;
  type: LedgerEntryType;
  amount: number;
  /** What a transfer cost each account. Zero for transactions. */
  sourceFee: number;
  destinationFee: number;
  description: string;
  /** Local calendar day, yyyy-MM-dd. */
  day: string;
  createdAt: string;
  /** Null for a transfer or a transaction without a category. */
  categoryId: string | null;
  categoryName: string | null;
  categoryIconKey: string | null;
  /** The account of a transaction, or where a transfer comes from. */
  accountId: string;
  accountName: string;
  toAccountId: string | null;
  toAccountName: string | null;
}

export interface HistoryFilters {
  query: string;
  type: LedgerEntryType | "all";
  categoryId: string | "all";
  accountId: string | "all";
  range: "all" | "today" | "7d" | "30d" | "custom";
  startDate: string;
  endDate: string;
}
