import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { transfersRepository } from "@/db/repositories/transfers-repository";
import { SUPPORTED_CURRENCIES } from "@/lib/constants";
import { getCurrentUserId } from "@/lib/current-user";
import type { LedgerRow } from "@/lib/guest-db";
import { notifyDatabaseChange } from "@/lib/live-query";
import { uploadLedgerRows } from "@/services/ledger-upload";
import type { AccountType, ThemeMode } from "@/types";
import { nowIso } from "@/utils/date-utils";

// The JSON shape mirrors the Flutter app's LedgerBackupService (version 1) so a
// backup created on either surface restores on the other. The app uses `date`,
// `note`, and `selectedCurrencyCode`; the web maps those to `transactionDate`,
// `description`, and `currencyCode`.
export interface BackupPayload {
  version: number;
  createdAt: string;
  settings?: {
    displayName?: string | null;
    selectedLanguage?: string | null;
    selectedCurrencyCode?: string | null;
    onboardingCompleted?: boolean;
    dailyReminderEnabled?: boolean;
    dailyReminderTime?: string | null;
    themeMode?: string | null;
  };
  accounts?: Array<Record<string, unknown>>;
  categories?: Array<Record<string, unknown>>;
  transactions?: Array<Record<string, unknown>>;
  transfers?: Array<Record<string, unknown>>;
}

function downloadJson(fileName: string, content: string) {
  const blob = new Blob([content], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  link.click();
  URL.revokeObjectURL(url);
}

function backupTimestamp(date = new Date()) {
  return date.toISOString().slice(0, 19).replace(/[:T]/g, "-");
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function toMinor(value: unknown) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

const ACCOUNT_TYPES: AccountType[] = ["cash", "bank", "mobile_money", "credit", "savings", "other"];
const THEME_MODES: ThemeMode[] = ["light", "dark", "system"];

/** The app writes "ThemeMode.dark" and "20:0"; the web writes "dark" and "20:00". */
export function readBackupSettings(settings: NonNullable<BackupPayload["settings"]>) {
  const theme = asString(settings.themeMode).split(".").pop();
  const time = /^(\d{1,2}):(\d{1,2})$/.exec(asString(settings.dailyReminderTime));
  const currency = asString(settings.selectedCurrencyCode);
  const language = settings.selectedLanguage;
  return {
    displayName: asString(settings.displayName).trim() || undefined,
    currencyCode: SUPPORTED_CURRENCIES.some((item) => item.code === currency) ? currency : undefined,
    language: language === "en" || language === "fr" ? language : undefined,
    themeMode: THEME_MODES.find((mode) => mode === theme),
    reminderEnabled: settings.dailyReminderEnabled === true,
    reminderTime: time ? `${time[1].padStart(2, "0")}:${time[2].padStart(2, "0")}` : "20:00"
  } as const;
}

type BackupRows = Record<"accounts" | "categories" | "transactions" | "transfers", LedgerRow[]>;

/**
 * Turns a backup into ledger rows. Records may point to accounts or categories
 * that were deleted before the backup; [known] lists the ids that already exist.
 */
export function readBackupRows(
  payload: BackupPayload,
  known: { accounts: Set<string>; categories: Set<string> },
  now = nowIso()
): BackupRows {
  const accounts: LedgerRow[] = (payload.accounts ?? []).map((raw) => ({
    id: asString(raw.id),
    name: asString(raw.name, "Account"),
    type: ACCOUNT_TYPES.find((type) => type === raw.type) ?? "other",
    opening_balance_minor: toMinor(raw.openingBalance),
    currency_code: "XAF",
    is_default: Boolean(raw.isDefault),
    display_order: Number(raw.displayOrder ?? 0),
    deleted_at: null
  }));
  const categories: LedgerRow[] = (payload.categories ?? []).map((raw, index) => ({
    id: asString(raw.id),
    name: asString(raw.name, "Category"),
    type: raw.type === "income" ? "income" : "expense",
    icon_key: asString(raw.iconKey) || null,
    color_key: asString(raw.colorKey) || null,
    is_default: Boolean(raw.isDefault),
    display_order: index,
    deleted_at: null
  }));

  const accountIds = new Set([...known.accounts, ...accounts.map((row) => asString(row.id))]);
  const categoryIds = new Set([...known.categories, ...categories.map((row) => asString(row.id))]);

  // A record needs its account, so one that is gone comes back as deleted.
  function accountIdOf(value: unknown) {
    const id = asString(value);
    if (id && !accountIds.has(id)) {
      accountIds.add(id);
      accounts.push({
        id,
        name: "Account",
        type: "other",
        opening_balance_minor: 0,
        currency_code: "XAF",
        is_default: false,
        display_order: accounts.length,
        deleted_at: now
      });
    }
    return id;
  }

  const transactions: LedgerRow[] = (payload.transactions ?? []).map((raw) => {
    const categoryId = asString(raw.categoryId);
    return {
      id: asString(raw.id),
      account_id: accountIdOf(raw.accountId),
      category_id: categoryIds.has(categoryId) ? categoryId : null,
      type: raw.type === "income" ? "income" : "expense",
      amount_minor: toMinor(raw.amount),
      currency_code: "XAF",
      description: asString(raw.note),
      affects_account_balance: raw.affectsAccountBalance !== false,
      transaction_date: asString(raw.date, now),
      created_at: asString(raw.createdAt, now),
      deleted_at: null
    };
  });
  const transfers: LedgerRow[] = (payload.transfers ?? []).map((raw) => ({
    id: asString(raw.id),
    from_account_id: accountIdOf(raw.fromAccountId),
    to_account_id: accountIdOf(raw.toAccountId),
    amount_minor: toMinor(raw.amount),
    source_fee_minor: toMinor(raw.sourceFee),
    destination_fee_minor: toMinor(raw.destinationFee),
    currency_code: "XAF",
    description: asString(raw.note),
    transfer_date: asString(raw.date, now),
    created_at: asString(raw.createdAt, now),
    deleted_at: null
  }));

  return {
    accounts: accounts.filter((row) => row.id),
    categories: categories.filter((row) => row.id),
    transactions: transactions.filter((row) => row.id && row.account_id),
    transfers: transfers.filter((row) => row.id && row.from_account_id && row.to_account_id)
  };
}

export const jsonBackupService = {
  async createBackup() {
    const [accounts, categories, transactions, transfers, settings, notification] = await Promise.all([
      accountsRepository.listActive(),
      categoriesRepository.listActive(),
      transactionsRepository.listActive(),
      transfersRepository.listActive(),
      settingsRepository.getSettings(),
      settingsRepository.getNotificationPreferences()
    ]);

    const payload: BackupPayload = {
      version: 1,
      createdAt: nowIso(),
      settings: {
        displayName: settings.displayName,
        selectedLanguage: settings.language,
        selectedCurrencyCode: settings.currencyCode,
        onboardingCompleted: settings.onboardingComplete,
        dailyReminderEnabled: notification.enabled,
        dailyReminderTime: notification.reminderTime ?? null,
        themeMode: settings.themeMode
      },
      accounts: accounts.map((account) => ({
        id: account.id,
        name: account.name,
        type: account.type,
        openingBalance: account.openingBalance,
        isDefault: account.isDefault,
        displayOrder: account.displayOrder,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt
      })),
      categories: categories.map((category) => ({
        id: category.id,
        name: category.name,
        type: category.type,
        isDefault: category.isDefault,
        iconKey: category.iconKey ?? null,
        colorKey: category.colorKey ?? null,
        createdAt: category.createdAt,
        updatedAt: category.updatedAt
      })),
      transactions: transactions.map((transaction) => ({
        id: transaction.id,
        type: transaction.type,
        amount: transaction.amount,
        categoryId: transaction.categoryId,
        accountId: transaction.accountId,
        date: transaction.transactionDate,
        note: transaction.description,
        affectsAccountBalance: transaction.affectsAccountBalance,
        createdAt: transaction.createdAt,
        updatedAt: transaction.updatedAt
      })),
      transfers: transfers.map((transfer) => ({
        id: transfer.id,
        fromAccountId: transfer.fromAccountId,
        toAccountId: transfer.toAccountId,
        amount: transfer.amount,
        sourceFee: transfer.sourceFee,
        destinationFee: transfer.destinationFee,
        date: transfer.transferDate,
        note: transfer.description,
        createdAt: transfer.createdAt,
        updatedAt: transfer.updatedAt
      }))
    };

    downloadJson(`moniilog_backup_${backupTimestamp()}.json`, JSON.stringify(payload, null, 2));
  },

  /**
   * Adds the backup's records to what is already here; a record that already
   * exists is replaced by the one in the backup.
   */
  async restoreBackup(content: string) {
    const payload = JSON.parse(content) as BackupPayload | null;
    if (!payload || typeof payload.version !== "number" || !Array.isArray(payload.accounts)) {
      throw new Error("This is not a Moniilog backup.");
    }

    const userId = await getCurrentUserId();
    if (!userId) throw new Error("Please sign in.");

    const [accounts, categories] = await Promise.all([
      accountsRepository.listActive(),
      categoriesRepository.listActive()
    ]);
    await uploadLedgerRows(
      userId,
      readBackupRows(payload, {
        accounts: new Set(accounts.map((account) => account.id)),
        categories: new Set(categories.map((category) => category.id))
      })
    );

    if (payload.settings) {
      const { reminderEnabled, reminderTime, displayName, ...settings } = readBackupSettings(payload.settings);
      const current = await settingsRepository.getSettings();
      await settingsRepository.updateNotificationPreferences({ enabled: reminderEnabled, reminderTime });
      await settingsRepository.updateSettings({
        ...settings,
        displayName: current.displayName || displayName,
        onboardingComplete: true
      });
    } else {
      await settingsRepository.setOnboardingComplete(true);
    }
    notifyDatabaseChange();
  }
};
