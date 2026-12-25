import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { RowList, SectionTitle } from "@/components/data-display/row-list";
import { Tile, TileGrid } from "@/components/data-display/tile";
import { AmountInput } from "@/components/forms/amount-input";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { budgetsRepository, type BudgetProgress } from "@/db/repositories/budgets-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { settingsPath } from "@/features/settings/settings-sections";
import { useSettings } from "@/hooks/use-settings";
import { getCategoryIcon } from "@/lib/category-icons";
import { useLiveQuery } from "@/lib/live-query";
import { cn } from "@/lib/utils";
import type { BudgetPeriod } from "@/types";
import { parseAmountText } from "@/utils/amount-input";
import { formatAmount, getCurrencySymbol } from "@/utils/formatting";

const PERIODS: BudgetPeriod[] = ["weekly", "monthly", "yearly"];

/** [compact] is the Home version: only what is set up, and nothing when empty. */
export function BudgetManager({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const data = useLiveQuery(async () => {
    const [budgets, categories, transactions] = await Promise.all([
      budgetsRepository.listActive(),
      categoriesRepository.listByType("expense"),
      transactionsRepository.listActive()
    ]);
    return { categories, progress: budgetsRepository.calculateProgress(budgets, transactions) };
  }, [settings?.userId]);

  const [isOpen, setIsOpen] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState<BudgetPeriod>("monthly");
  const [isSaving, setIsSaving] = useState(false);

  if (!data) return null;
  const { categories, progress } = data;
  const nameOf = (id: string) => categories.find((category) => category.id === id)?.name ?? t("category");

  const list = (
    <RowList>
      {progress.map((item) => (
        <BudgetRow
          key={item.budget.id}
          item={item}
          name={nameOf(item.budget.categoryId)}
          onDelete={() =>
            void budgetsRepository.deleteBudget(item.budget.id).catch(() => toast.error(t("saveFailed")))
          }
        />
      ))}
    </RowList>
  );

  if (compact) {
    if (progress.length === 0) return null;
    return (
      <section>
        <SectionTitle>{t("budgets")}</SectionTitle>
        <TileGrid className="sm:grid-cols-3">
          {progress.map((item) => (
            <Tile
              key={item.budget.id}
              icon={getCategoryIcon(categories.find(({ id }) => id === item.budget.categoryId)?.iconKey, "expense")}
              title={nameOf(item.budget.categoryId)}
              value={formatAmount(item.spent)}
              valueClassName={item.isOverBudget ? "text-danger" : undefined}
              detail={`/ ${formatAmount(item.budget.amount)}, ${t(item.budget.period).toLowerCase()}`}
              onClick={() => navigate(settingsPath("budgets"))}
            >
              <BudgetBar item={item} />
            </Tile>
          ))}
        </TileGrid>
      </section>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const limit = parseAmountText(amount);
    if (!categoryId) return void toast.error(t("chooseCategoryBeforeSaving"));
    if (!limit || limit <= 0) return void toast.error(t("enterAmount"));

    setIsSaving(true);
    try {
      // One budget per category: a second one replaces the first.
      const existing = progress.find((item) => item.budget.categoryId === categoryId);
      await budgetsRepository.upsertBudget({ id: existing?.budget.id, categoryId, amount: limit, period });
      setIsOpen(false);
      setCategoryId("");
      setAmount("");
      setPeriod("monthly");
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      {progress.length > 0 ? list : <p className="text-sm text-muted-foreground">{t("budgetsEmpty")}</p>}
      <Button variant="outline" size="lg" className="text-primary" onClick={() => setIsOpen(true)}>
        <Plus className="size-4" />
        {t("addBudget")}
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("addBudget")}</DialogTitle>
            <DialogDescription>{t("budgetsEmpty")}</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
            <FieldShell label={t("category")} htmlFor="budgetCategory">
              <NativeSelect id="budgetCategory" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">{t("chooseCategory")}</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            </FieldShell>
            <FieldShell
              label={t("amountIn", { currency: getCurrencySymbol(settings?.currencyCode ?? "") })}
              htmlFor="budgetAmount"
            >
              <AmountInput id="budgetAmount" placeholder="0" value={amount} onValueChange={setAmount} />
            </FieldShell>
            <FieldShell label={t("howOften")} htmlFor="budgetPeriod">
              <NativeSelect
                id="budgetPeriod"
                value={period}
                onChange={(event) => setPeriod(event.target.value as BudgetPeriod)}
              >
                {PERIODS.map((item) => (
                  <option key={item} value={item}>
                    {t(item)}
                  </option>
                ))}
              </NativeSelect>
            </FieldShell>
            <Button type="submit" size="lg" isLoading={isSaving}>
              {t("save")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function BudgetRow({ item, name, onDelete }: { item: BudgetProgress; name: string; onDelete: () => void }) {
  const { t } = useTranslation();
  const { budget, spent, isOverBudget } = item;

  return (
    <div className="flex items-center gap-2 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 break-words">
            {name} <span className="text-xs text-muted-foreground">({t(budget.period).toLowerCase()})</span>
          </span>
          <span className={cn("shrink-0 font-semibold tabular-nums", isOverBudget && "text-danger")}>
            {formatAmount(spent)}
            <span className="font-normal text-muted-foreground"> / {formatAmount(budget.amount)}</span>
          </span>
        </div>
        <BudgetBar item={item} />
        {isOverBudget ? (
          <p className="mt-1 text-xs text-danger">
            {t("overBudgetBy", { amount: formatAmount(spent - budget.amount) })}
          </p>
        ) : null}
      </div>
      <Button variant="ghost" size="icon" aria-label={`${t("delete")}: ${name}`} onClick={onDelete}>
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

function BudgetBar({ item }: { item: BudgetProgress }) {
  return (
    <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <span
        className={cn("block h-full rounded-full", item.isOverBudget ? "bg-danger" : "bg-primary")}
        style={{ width: `${item.percentage}%` }}
      />
    </span>
  );
}
