import { subDays } from "date-fns";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { transfersRepository } from "@/db/repositories/transfers-repository";
import type { HistoryFilters, LedgerHistoryItem } from "@/types";
import { newestFirst, toDateInputValue } from "@/utils/date-utils";

export const defaultHistoryFilters: HistoryFilters = {
  query: "",
  type: "all",
  categoryId: "all",
  accountId: "all",
  range: "all",
  startDate: "",
  endDate: ""
};

function rangeBounds(filters: HistoryFilters, today: Date): { start: string; end: string } {
  const end = toDateInputValue(today);
  switch (filters.range) {
    case "today":
      return { start: end, end };
    case "7d":
      return { start: toDateInputValue(subDays(today, 6)), end };
    case "30d":
      return { start: toDateInputValue(subDays(today, 29)), end };
    case "custom":
      return { start: filters.startDate, end: filters.endDate };
    default:
      return { start: "", end: "" };
  }
}

/** An empty start or end date leaves that side open. */
export function filterHistory(items: LedgerHistoryItem[], filters: HistoryFilters, today = new Date()) {
  const { start, end } = rangeBounds(filters, today);
  const words = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.type !== "all" && item.type !== filters.type) return false;
    if (filters.categoryId !== "all" && item.categoryId !== filters.categoryId) return false;
    if (filters.accountId !== "all" && item.accountId !== filters.accountId && item.toAccountId !== filters.accountId) {
      return false;
    }
    if ((start && item.day < start) || (end && item.day > end)) return false;
    return (
      !words ||
      [item.description, item.categoryName, item.accountName, item.toAccountName, String(item.amount)].some((text) =>
        text?.toLowerCase().includes(words)
      )
    );
  });
}

export const historyRepository = {
  async listAll(): Promise<LedgerHistoryItem[]> {
    const [transactions, transfers] = await Promise.all([
      transactionsRepository.listWithRelations(),
      transfersRepository.listWithRelations()
    ]);

    return [
      ...transactions.map(
        (transaction): LedgerHistoryItem => ({
          id: transaction.id,
          type: transaction.type,
          amount: transaction.amount,
          sourceFee: 0,
          destinationFee: 0,
          description: transaction.description,
          day: transaction.transactionDate,
          createdAt: transaction.createdAt,
          categoryId: transaction.categoryId,
          categoryName: transaction.categoryName,
          categoryIconKey: transaction.categoryIconKey ?? null,
          accountId: transaction.accountId,
          accountName: transaction.accountName,
          toAccountId: null,
          toAccountName: null
        })
      ),
      ...transfers.map(
        (transfer): LedgerHistoryItem => ({
          id: transfer.id,
          type: "transfer",
          amount: transfer.amount,
          sourceFee: transfer.sourceFee,
          destinationFee: transfer.destinationFee,
          description: transfer.description,
          day: transfer.transferDate,
          createdAt: transfer.createdAt,
          categoryId: null,
          categoryName: null,
          categoryIconKey: null,
          accountId: transfer.fromAccountId,
          accountName: transfer.fromAccountName,
          toAccountId: transfer.toAccountId,
          toAccountName: transfer.toAccountName
        })
      )
    ].sort(newestFirst);
  }
};
