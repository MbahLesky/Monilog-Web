import { useState, type FormEvent } from "react";
import { Plus, Repeat, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Row, RowList, SectionTitle } from "@/components/data-display/row-list";
import { Tile, TileGrid } from "@/components/data-display/tile";
import { AmountInput } from "@/components/forms/amount-input";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { recurringRepository } from "@/db/repositories/recurring-repository";
import { settingsPath } from "@/features/settings/settings-sections";
import { useSettings } from "@/hooks/use-settings";
import { useLiveQuery } from "@/lib/live-query";
import type { RecurringFrequency, RecurringTransaction, TransactionType } from "@/types";
import { parseAmountText } from "@/utils/amount-input";
import { toDateInputValue, toLedgerDay } from "@/utils/date-utils";
import { formatAmount, formatDay, getCurrencySymbol } from "@/utils/formatting";

const FREQUENCIES: RecurringFrequency[] = ["daily", "weekly", "monthly", "yearly"];

/** [compact] is the Home version: only what is active, and nothing when empty. */
export function RecurringManager({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const items = useLiveQuery(() => recurringRepository.listActive(), [settings?.userId]);
  const [isOpen, setIsOpen] = useState(false);

  if (!items) return null;
  const subtitleOf = (item: RecurringTransaction) =>
    `${t(item.frequency)}, ${t("nextOn", { date: formatDay(toLedgerDay(item.nextOccurrence)) })}`;
  const valueOf = (item: RecurringTransaction) =>
    `${item.type === "income" ? "+" : "-"}${formatAmount(item.amount)}`;

  if (compact) {
    const active = items.filter((item) => item.isActive);
    if (active.length === 0) return null;
    return (
      <section>
        <SectionTitle>{t("repeating")}</SectionTitle>
        <TileGrid className="sm:grid-cols-3">
          {active.map((item) => (
            <Tile
              key={item.id}
              icon={Repeat}
              title={item.description}
              value={valueOf(item)}
              detail={t("nextOn", { date: formatDay(toLedgerDay(item.nextOccurrence)) })}
              onClick={() => navigate(settingsPath("repeating"))}
            />
          ))}
        </TileGrid>
      </section>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">{t("repeatingEmpty")}</p>
      {items.length > 0 ? (
        <RowList>
          {items.map((item) => (
            <Row key={item.id} title={item.description} subtitle={subtitleOf(item)} value={valueOf(item)}>
              <Switch
                checked={item.isActive}
                aria-label={`${t("active")}: ${item.description}`}
                onCheckedChange={(checked) =>
                  void recurringRepository.toggleActive(item.id, checked).catch(() => toast.error(t("saveFailed")))
                }
              />
              <Button
                variant="ghost"
                size="icon"
                className="-mx-2"
                aria-label={`${t("delete")}: ${item.description}`}
                onClick={() => void recurringRepository.delete(item.id).catch(() => toast.error(t("saveFailed")))}
              >
                <Trash2 className="size-4" />
              </Button>
            </Row>
          ))}
        </RowList>
      ) : null}
      <Button variant="outline" size="lg" className="text-primary" onClick={() => setIsOpen(true)}>
        <Plus className="size-4" />
        {t("addRepeating")}
      </Button>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("addRepeating")}</DialogTitle>
            <DialogDescription className="sr-only">{t("repeatingEmpty")}</DialogDescription>
          </DialogHeader>
          <RecurringForm currencyCode={settings?.currencyCode ?? ""} onSaved={() => setIsOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function RecurringForm({ currencyCode, onSaved }: { currencyCode: string; onSaved: () => void }) {
  const { t } = useTranslation();
  const accounts = useLiveQuery(() => accountsRepository.listActive(), []) ?? [];
  const categories = useLiveQuery(() => categoriesRepository.listActive(), []) ?? [];
  const [type, setType] = useState<TransactionType>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [nextDay, setNextDay] = useState(toDateInputValue());
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = parseAmountText(amount);
    if (!description.trim()) return void toast.error(t("repeatingNeedsName"));
    if (!value || value <= 0) return void toast.error(t("enterAmount"));

    setIsSaving(true);
    try {
      await recurringRepository.upsert({
        description: description.trim(),
        amount: value,
        type,
        accountId: accountId || accounts[0].id,
        categoryId: categoryId || null,
        frequency,
        nextOccurrence: nextDay || toDateInputValue()
      });
      onSaved();
    } catch {
      toast.error(t("saveFailed"));
      setIsSaving(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
      <Segmented
        label={t("type")}
        value={type}
        options={[
          { value: "expense", label: t("expense") },
          { value: "income", label: t("income") }
        ]}
        onChange={(next) => {
          setType(next);
          setCategoryId("");
        }}
      />
      <FieldShell label={t("setupNameLabel")} htmlFor="repeatingName">
        <Input
          id="repeatingName"
          maxLength={60}
          placeholder={t("repeatingNameHint")}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </FieldShell>
      <FieldShell label={t("amountIn", { currency: getCurrencySymbol(currencyCode) })} htmlFor="repeatingAmount">
        <AmountInput id="repeatingAmount" placeholder="0" value={amount} onValueChange={setAmount} />
      </FieldShell>
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldShell label={t("account")} htmlFor="repeatingAccount">
          <NativeSelect id="repeatingAccount" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </NativeSelect>
        </FieldShell>
        <FieldShell label={t("category")} htmlFor="repeatingCategory">
          <NativeSelect id="repeatingCategory" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">{t("noCategory")}</option>
            {categories
              .filter((category) => category.type === type)
              .map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
          </NativeSelect>
        </FieldShell>
        <FieldShell label={t("howOften")} htmlFor="repeatingFrequency">
          <NativeSelect
            id="repeatingFrequency"
            value={frequency}
            onChange={(event) => setFrequency(event.target.value as RecurringFrequency)}
          >
            {FREQUENCIES.map((item) => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </NativeSelect>
        </FieldShell>
        <FieldShell label={t("nextDate")} htmlFor="repeatingDate">
          <Input id="repeatingDate" type="date" value={nextDay} onChange={(event) => setNextDay(event.target.value)} />
        </FieldShell>
      </div>
      <Button type="submit" size="lg" isLoading={isSaving} disabled={accounts.length === 0}>
        {t("save")}
      </Button>
    </form>
  );
}
