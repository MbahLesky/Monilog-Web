import { useEffect, useRef, useState } from "react";
import { FileUp, History, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Row, RowIcon, RowList } from "@/components/data-display/row-list";
import { AmountInput } from "@/components/forms/amount-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { useRestoreBackup } from "@/features/import-export/use-restore-backup";
import { SetupPage } from "@/features/onboarding/setup-page";
import { useSettings } from "@/hooks/use-settings";
import { getAccountIcon, guessAccountType } from "@/lib/account-icons";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { ROUTES } from "@/routes/route-constants";
import { trackEvent } from "@/services/telemetry-service";
import type { AccountType } from "@/types";
import { amountToText, parseAmountText } from "@/utils/amount-input";
import { getCurrencySymbol } from "@/utils/formatting";

interface AccountDraft {
  key: string;
  /** Missing until the account is saved. */
  id?: string;
  name: string;
  type: AccountType;
  balance: string;
  savedBalance: string;
  canRename: boolean;
  canRemove: boolean;
}

// Kept while the person visits the import page and comes back.
let unsavedDrafts: AccountDraft[] = [];

async function loadDrafts(): Promise<AccountDraft[]> {
  const accounts = await accountsRepository.listWithBalances();
  const drafts = accounts.map((account): AccountDraft => {
    const savedBalance = account.currentBalance === 0 ? "" : amountToText(account.currentBalance);
    const unsaved = unsavedDrafts.find((draft) => draft.id === account.id);
    return {
      key: account.id,
      id: account.id,
      name: account.name,
      type: account.type,
      balance: unsaved && unsaved.balance !== unsaved.savedBalance ? unsaved.balance : savedBalance,
      savedBalance,
      canRename: false,
      canRemove: !account.isDefault && account.incomeTotal === 0 && account.expenseTotal === 0
    };
  });

  const isKnown = (name: string) =>
    drafts.some((draft) => draft.name.trim().toLowerCase() === name.trim().toLowerCase());
  const added = unsavedDrafts.filter((draft) => !draft.id && !isKnown(draft.name));
  if (unsavedDrafts.length === 0 && !drafts.some((draft) => draft.type === "mobile_money")) {
    added.push({
      key: "mobile-money",
      name: "Mobile Money",
      type: "mobile_money",
      balance: "",
      savedBalance: "",
      canRename: false,
      canRemove: true
    });
  }
  return [...drafts, ...added];
}

export function OnboardingBalancesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const symbol = getCurrencySymbol(settings?.currencyCode ?? "");
  const [drafts, setDrafts] = useState<AccountDraft[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const removedIds = useRef<string[]>([]);
  const nextKey = useRef(0);
  const { restore, fileInput } = useRestoreBackup(() => {
    unsavedDrafts = [];
    navigate(ROUTES.dashboard, { replace: true });
  });

  useEffect(() => {
    void loadDrafts().then(setDrafts);
  }, []);

  function change(key: string, updates: Partial<AccountDraft>) {
    setDrafts((current) => current?.map((draft) => (draft.key === key ? { ...draft, ...updates } : draft)) ?? null);
  }

  function remove(draft: AccountDraft) {
    if (draft.id) removedIds.current.push(draft.id);
    setDrafts((current) => current?.filter((item) => item.key !== draft.key) ?? null);
  }

  function addAccount() {
    nextKey.current += 1;
    const draft: AccountDraft = {
      key: `new-${nextKey.current}`,
      name: "",
      type: "other",
      balance: "",
      savedBalance: "",
      canRename: true,
      canRemove: true
    };
    setDrafts((current) => [...(current ?? []), draft]);
  }

  async function handleSubmit() {
    if (!drafts || isSaving) return;
    if (drafts.some((draft) => !draft.name.trim() && draft.balance)) {
      toast.error(t("accountNeedsName"));
      return;
    }

    setIsSaving(true);
    try {
      for (const id of removedIds.current) await accountsRepository.softDelete(id);
      removedIds.current = [];

      await accountsRepository.setCurrentBalances(
        drafts
          .filter((draft) => draft.id && draft.balance !== draft.savedBalance)
          .map((draft) => ({ id: draft.id!, balance: parseAmountText(draft.balance) ?? 0 }))
      );

      const added = drafts.filter((draft) => !draft.id && draft.name.trim());
      for (const draft of added) {
        const account = await accountsRepository.createAccount({
          name: draft.name,
          type: draft.canRename ? guessAccountType(draft.name) : draft.type,
          openingBalance: parseAmountText(draft.balance) ?? 0
        });
        // A retry after a failure must not add this one twice.
        change(draft.key, { id: account.id, savedBalance: draft.balance, canRename: false });
      }

      unsavedDrafts = [];
      // Counts only: no balance figures leave the device.
      trackEvent(ANALYTICS_EVENTS.onboardingStepCompleted, { step: "balances", accounts_created: added.length });
      navigate(ROUTES.onboardingReminder);
    } catch (error) {
      console.error("[Setup] Could not save the accounts:", error);
      toast.error(t("saveFailed"));
      setIsSaving(false);
    }
  }

  return (
    <SetupPage
      step="balances"
      title={t("setupMoneyTitle")}
      subtitle={t("setupMoneySubtitle")}
      onBack={() => navigate(ROUTES.onboardingCurrency)}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" size="lg" isLoading={isSaving} disabled={!drafts}>
          {t("continueAction")}
        </Button>
      }
    >
      <RowList>
        {(drafts ?? []).map((draft) => (
          <div key={draft.key} className="flex min-h-14 items-center gap-3 py-2">
            <span className="contents max-[359px]:hidden">
              <RowIcon icon={getAccountIcon(draft.type)} />
            </span>
            {draft.canRename ? (
              <Input
                autoFocus
                aria-label={t("accountName")}
                placeholder={t("accountName")}
                maxLength={40}
                className="min-w-0 flex-1 px-2.5"
                value={draft.name}
                onChange={(event) =>
                  change(draft.key, { name: event.target.value, type: guessAccountType(event.target.value) })
                }
              />
            ) : (
              <span className="min-w-0 flex-1 break-words text-sm">{draft.name}</span>
            )}
            <div className="relative w-[8.75rem] shrink-0 max-[359px]:w-[7.25rem]">
              <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs text-muted-foreground max-[359px]:hidden">
                {symbol}
              </span>
              <AmountInput
                aria-label={`${t("balance")}: ${draft.name || t("accountName")}`}
                allowNegative
                placeholder="0"
                className="pl-11 pr-2.5 max-[359px]:pl-2.5 text-right font-semibold"
                value={draft.balance}
                onValueChange={(balance) => change(draft.key, { balance })}
              />
            </div>
            {draft.canRemove ? (
              <button
                type="button"
                aria-label={`${t("removeAccount")}: ${draft.name}`}
                onClick={() => remove(draft)}
                className="-mr-2 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
        ))}
      </RowList>

      <Button type="button" variant="outline" className="text-primary" onClick={addAccount}>
        <Plus className="size-4" />
        {t("addAnotherAccount")}
      </Button>

      <div className="mt-2">
        <p className="mb-2 text-xs text-muted-foreground">{t("setupUsedBefore")}</p>
        <RowList>
          <Row
            icon={FileUp}
            title={t("importRecords")}
            opens
            onClick={() => {
              unsavedDrafts = drafts ?? [];
              navigate(ROUTES.onboardingImport);
            }}
          />
          <Row icon={History} title={t("restoreFromBackup")} opens onClick={restore} />
        </RowList>
        {fileInput}
      </div>
    </SetupPage>
  );
}
