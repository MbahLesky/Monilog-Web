import i18n from "@/i18n";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { dashboardRepository } from "@/db/repositories/dashboard-repository";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import type { LedgerHistoryItem, TransactionType } from "@/types";
import { toDateInputValue } from "@/utils/date-utils";
import { formatCurrency } from "@/utils/formatting";

/** "-2500 taxi", "+50 000 salary" or "2500 lunch": no sign means it was spent. */
export function parseChatEntry(text: string) {
  const match = text.trim().match(/^([+-]?)\s*(\d[\d\s.,]*?)\s+([^\d\s].*)$/);
  if (!match) return null;

  const digits = match[2].replace(/\s/g, "");
  // One or two digits after the last mark are cents; anything else groups thousands.
  const [, whole, cents] = digits.match(/^(.*?)(?:[.,](\d{1,2}))?$/) ?? [];
  const amount = Number(`${whole.replace(/[.,]/g, "")}.${cents ?? 0}`);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  return { type: (match[1] === "+" ? "income" : "expense") as TransactionType, amount, note: match[3].trim() };
}

function describe(item: LedgerHistoryItem, money: (value: number) => string) {
  if (item.type === "transfer") {
    const route = i18n.t("transferFromTo", { from: item.accountName, to: item.toAccountName });
    return `• ${money(item.amount)} · ${route}`;
  }
  const sign = item.type === "income" ? "+" : "-";
  return `• ${sign}${money(item.amount)} · ${item.categoryName ?? i18n.t("noCategory")} · ${item.accountName}`;
}

export const inAppChatService = {
  /** Answers one message, saving a transaction when the message is one. */
  async reply(input: string): Promise<string> {
    const text = input.trim();
    const { currencyCode } = await settingsRepository.getSettings();
    const money = (value: number) => formatCurrency(value, currencyCode);

    if (/^(balance|my balance|solde|mon solde)$/i.test(text)) {
      const { currentBalance, accounts } = await dashboardRepository.getSnapshot();
      return [
        i18n.t("chatBalance", { amount: money(currentBalance) }),
        ...accounts.map((account) => `• ${account.name}: ${money(account.currentBalance)}`)
      ].join("\n");
    }

    if (/^(summary|recap|résumé|resume|ce mois|this month)$/i.test(text)) {
      const { receivedThisMonth, spentThisMonth, currentBalance } = await dashboardRepository.getSnapshot();
      return i18n.t("chatSummary", {
        received: money(receivedThisMonth),
        spent: money(spentThisMonth),
        balance: money(currentBalance)
      });
    }

    if (/^(recent|history|last|récent|recent|historique)$/i.test(text)) {
      const { recent } = await dashboardRepository.getSnapshot();
      if (recent.length === 0) return i18n.t("recentEmpty");
      return recent.map((item) => describe(item, money)).join("\n");
    }

    const entry = parseChatEntry(text);
    if (!entry) return i18n.t("chatHelp");

    const [accounts, categories] = await Promise.all([
      accountsRepository.listActive(),
      categoriesRepository.listByType(entry.type)
    ]);
    const account = accounts[0];
    if (!account) return i18n.t("chooseAccountBeforeSaving");
    const note = entry.note.toLowerCase();
    // A category is only set when the message names it: guessing would skew the reports.
    const category = categories.find((item) => note.includes(item.name.trim().toLowerCase()));

    await transactionsRepository.createTransaction({
      amount: entry.amount,
      type: entry.type,
      accountId: account.id,
      categoryId: category?.id ?? null,
      description: entry.note,
      transactionDate: toDateInputValue()
    });

    const { currentBalance } = await dashboardRepository.getSnapshot();
    return i18n.t("chatSaved", {
      entry: `${entry.type === "income" ? "+" : "-"}${money(entry.amount)} · ${category?.name ?? i18n.t("noCategory")} · ${account.name}`,
      balance: money(currentBalance)
    });
  }
};
