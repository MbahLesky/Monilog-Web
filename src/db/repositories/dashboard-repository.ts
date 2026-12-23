import { accountsRepository } from "@/db/repositories/accounts-repository";
import { historyRepository } from "@/db/repositories/history-repository";
import type { AccountBalanceSnapshot, LedgerHistoryItem } from "@/types";
import { toDateInputValue } from "@/utils/date-utils";

const RECENT_COUNT = 5;

export interface DashboardSnapshot {
  currentBalance: number;
  totalIncome: number;
  totalExpenses: number;
  spentToday: number;
  receivedThisMonth: number;
  spentThisMonth: number;
  accounts: AccountBalanceSnapshot[];
  recent: LedgerHistoryItem[];
}

/** Moving money costs nothing but its fee. */
function costOf(item: LedgerHistoryItem) {
  return item.type === "expense" ? item.amount : item.sourceFee + item.destinationFee;
}

function sum(items: LedgerHistoryItem[], valueOf: (item: LedgerHistoryItem) => number) {
  return items.reduce((total, item) => total + valueOf(item), 0);
}

export const dashboardRepository = {
  async getSnapshot(): Promise<DashboardSnapshot> {
    const [accounts, history] = await Promise.all([
      accountsRepository.listWithBalances(),
      historyRepository.listAll()
    ]);

    const today = toDateInputValue();
    const thisMonth = history.filter((item) => item.day.startsWith(today.slice(0, 7)));
    const incomeOf = (item: LedgerHistoryItem) => (item.type === "income" ? item.amount : 0);

    return {
      currentBalance: accounts.reduce((total, account) => total + account.currentBalance, 0),
      totalIncome: sum(history, incomeOf),
      totalExpenses: sum(history, costOf),
      spentToday: sum(
        history.filter((item) => item.day === today),
        costOf
      ),
      receivedThisMonth: sum(thisMonth, incomeOf),
      spentThisMonth: sum(thisMonth, costOf),
      accounts,
      recent: history.slice(0, RECENT_COUNT)
    };
  }
};
