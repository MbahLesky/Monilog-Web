import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { transfersRepository } from "@/db/repositories/transfers-repository";
import { EntryForm, type EntryValues } from "@/features/transactions/entry-form";
import { TOUR_LENGTH } from "@/features/tutorials/tour-steps";
import { useSettings } from "@/hooks/use-settings";
import { useLiveQuery } from "@/lib/live-query";
import { ROUTES } from "@/routes/route-constants";
import { useUiStore } from "@/store/ui-store";
import type { Category, TransactionRecord } from "@/types";
import { amountToText } from "@/utils/amount-input";
import { toDateInputValue } from "@/utils/date-utils";

const RECENT_FOR_ORDER = 100;

/** Categories in use come first; the rest keep their own order. */
function byRecentUse(categories: Category[], transactions: TransactionRecord[]) {
  const uses = new Map<string | null, number>();
  for (const { categoryId } of transactions.slice(0, RECENT_FOR_ORDER)) {
    uses.set(categoryId, (uses.get(categoryId) ?? 0) + 1);
  }
  return [...categories].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}

/** Null when the entry to change no longer exists. */
async function loadForm(editId: string | null, wantsTransfer: boolean) {
  const [accounts, categories, transactions] = await Promise.all([
    accountsRepository.listActive(),
    categoriesRepository.listActive(),
    transactionsRepository.listActive()
  ]);

  const lastAccount = accounts.find((account) => account.id === transactions[0]?.accountId) ?? accounts[0];
  let initial: EntryValues = {
    type: wantsTransfer ? "transfer" : "expense",
    amount: "",
    categoryId: "",
    accountId: lastAccount?.id ?? "",
    toAccountId: accounts.find((account) => account.id !== lastAccount?.id)?.id ?? "",
    day: toDateInputValue(),
    note: "",
    sourceFee: "",
    destinationFee: ""
  };

  if (editId && wantsTransfer) {
    const transfer = await transfersRepository.getById(editId);
    if (!transfer) return null;
    initial = {
      ...initial,
      amount: amountToText(transfer.amount),
      accountId: transfer.fromAccountId,
      toAccountId: transfer.toAccountId,
      day: transfer.transferDate,
      note: transfer.description,
      sourceFee: transfer.sourceFee ? amountToText(transfer.sourceFee) : "",
      destinationFee: transfer.destinationFee ? amountToText(transfer.destinationFee) : ""
    };
  } else if (editId) {
    const transaction = transactions.find((item) => item.id === editId);
    if (!transaction) return null;
    initial = {
      ...initial,
      type: transaction.type,
      amount: amountToText(transaction.amount),
      categoryId: transaction.categoryId ?? "",
      accountId: transaction.accountId,
      day: transaction.transactionDate,
      note: transaction.description
    };
  }

  return { accounts, categories: byRecentUse(categories, transactions), initial };
}

export function AddTransactionPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const settings = useSettings();
  const tourStep = useUiStore((state) => state.tourStep);
  const setTourStep = useUiStore((state) => state.setTourStep);

  const editId = params.get("edit");
  const wantsTransfer = params.get("type") === "transfer";
  const formKey = `${editId ?? "new"}-${wantsTransfer}`;
  const form = useLiveQuery(
    async () => ({ key: formKey, data: await loadForm(editId, wantsTransfer) }),
    [formKey, settings?.userId]
  );

  const title = t(editId ? (wantsTransfer ? "editTransfer" : "editTransaction") : "addTransaction");
  const goBack = () => navigate(-1);

  if (!settings || form?.key !== formKey) {
    return <PageShell title={title}>{null}</PageShell>;
  }

  if (!form.data) {
    return (
      <PageShell title={t("recordNotFound")}>
        <Button onClick={() => navigate(ROUTES.transactions, { replace: true })}>{t("backToHistory")}</Button>
      </PageShell>
    );
  }

  return (
    <PageShell title={title} onBack={editId ? goBack : undefined}>
      <EntryForm
        key={formKey}
        entryId={editId ?? undefined}
        initial={form.data.initial}
        accounts={form.data.accounts}
        categories={form.data.categories}
        currencyCode={settings.currencyCode}
        tip={
          tourStep === "record"
            ? (hasAmount) => (
                <TourTip
                  position={hasAmount ? 3 : 2}
                  onSkip={() => {
                    setTourStep("balance");
                    navigate(ROUTES.dashboard);
                  }}
                >
                  {t(hasAmount ? "tourSaveBody" : "tourAmountBody")}
                </TourTip>
              )
            : undefined
        }
        onSaved={() => {
          if (editId) {
            goBack();
            return;
          }
          if (tourStep === "record") setTourStep("balance", { recorded: true });
          navigate(ROUTES.dashboard);
        }}
      />
    </PageShell>
  );
}

function TourTip({ position, onSkip, children }: { position: number; onSkip: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-3">
      <p className="text-sm">{children}</p>
      <div className="mt-1 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{t("tourProgress", { step: position, total: TOUR_LENGTH })}</span>
        <button type="button" onClick={onSkip} className="py-1 text-sm font-medium text-primary hover:underline">
          {t("tourSkipStep")}
        </button>
      </div>
    </div>
  );
}
