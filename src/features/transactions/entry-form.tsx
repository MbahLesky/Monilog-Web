import { useState, type FormEvent, type ReactNode } from "react";
import { AlignLeft, CalendarDays, Coins, Ellipsis, LogIn, Plus, Trash2, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { AmountInput } from "@/components/forms/amount-input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { transfersRepository } from "@/db/repositories/transfers-repository";
import { transferSchema } from "@/features/transfers/transfer-schema";
import { getAccountIcon } from "@/lib/account-icons";
import { getCategoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { trackEvent } from "@/services/telemetry-service";
import type { Account, Category, LedgerEntryType } from "@/types";
import { parseAmountText } from "@/utils/amount-input";
import { getCurrencySymbol } from "@/utils/formatting";

const QUICK_CATEGORIES = 5;

export interface EntryValues {
  type: LedgerEntryType;
  amount: string;
  categoryId: string;
  accountId: string;
  toAccountId: string;
  day: string;
  note: string;
  sourceFee: string;
  destinationFee: string;
}

interface EntryFormProps {
  /** Set when changing an existing entry. */
  entryId?: string;
  initial: EntryValues;
  currencyCode: string;
  accounts: Account[];
  /** Most used first. */
  categories: Category[];
  tip?: (hasAmount: boolean) => ReactNode;
  onSaved: (type: LedgerEntryType) => void;
}

export function EntryForm({ entryId, initial, currencyCode, accounts, categories, tip, onSaved }: EntryFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [isChoosingCategory, setIsChoosingCategory] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const { type } = values;
  const isTransfer = type === "transfer";
  const amount = parseAmountText(values.amount);
  const account = accounts.find((item) => item.id === values.accountId);
  const options = categories.filter((category) => category.type === type);
  const quick = options.slice(0, QUICK_CATEGORIES);
  const chosen = options.find((category) => category.id === values.categoryId);
  // A category picked under "More" takes the last place, so the choice stays visible.
  if (chosen && !quick.includes(chosen)) quick.splice(QUICK_CATEGORIES - 1, 1, chosen);

  function change(updates: Partial<EntryValues>) {
    setValues((current) => ({ ...current, ...updates }));
  }

  function changeType(next: LedgerEntryType) {
    change({ type: next, categoryId: next === initial.type ? initial.categoryId : "" });
  }

  async function save() {
    if (isTransfer) {
      const result = transferSchema.safeParse({
        fromAccountId: values.accountId,
        toAccountId: values.toAccountId,
        amount: amount ?? 0,
        sourceFee: parseAmountText(values.sourceFee) ?? 0,
        destinationFee: parseAmountText(values.destinationFee) ?? 0,
        transferDate: values.day,
        description: values.note
      });
      if (!result.success) throw new Error(t(result.error.issues[0].message));
      if (entryId) await transfersRepository.updateTransfer(entryId, result.data);
      else await transfersRepository.createTransfer(result.data);
      return;
    }

    if (!amount || amount <= 0) throw new Error(t("enterAmount"));
    // An older entry may have no category: changing it must stay possible.
    if (!values.categoryId && !(entryId && !initial.categoryId)) throw new Error(t("chooseCategoryBeforeSaving"));
    if (!values.accountId) throw new Error(t("chooseAccountBeforeSaving"));
    if (!values.day) throw new Error(t("chooseDate"));

    const transaction = {
      amount,
      type,
      accountId: values.accountId,
      categoryId: values.categoryId || null,
      description: values.note,
      transactionDate: values.day
    };
    if (entryId) await transactionsRepository.updateTransaction(entryId, transaction);
    else await transactionsRepository.createTransaction(transaction);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    try {
      await save();
      if (!entryId) trackEvent(isTransfer ? ANALYTICS_EVENTS.transferCreated : ANALYTICS_EVENTS.transactionAdded, { type });
      // The tour says so itself, and a message would cover the balance it shows.
      if (!tip) toast.success(t(isTransfer ? "transferSavedToRecords" : "transactionSaved"));
      onSaved(type);
    } catch (error) {
      // Server errors aren't Error objects with our own words.
      toast.error(error instanceof Error && !("code" in error) ? error.message : t("saveFailed"));
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!entryId) return;
    try {
      await (isTransfer ? transfersRepository : transactionsRepository).softDelete(entryId);
      toast.success(t(isTransfer ? "transferDeleted" : "transactionDeleted"));
      onSaved(type);
    } catch {
      toast.error(t("saveFailed"));
    }
  }

  return (
    <form noValidate className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2 lg:gap-8"
      onSubmit={(event) => void handleSubmit(event)}
    >
      {/* Two columns on a computer; on a phone the parts simply follow each other. */}
      <div className="contents lg:grid lg:min-w-0 lg:content-start lg:gap-4">
        {entryId && initial.type === "transfer" ? null : (
          <Segmented<LedgerEntryType>
            label={t("type")}
            value={type}
            options={[
              { value: "expense", label: t("expense"), activeClassName: "text-danger" },
              { value: "income", label: t("income"), activeClassName: "text-primary" },
              // An existing expense can't become a transfer: they are stored apart.
              ...(entryId ? [] : [{ value: "transfer" as const, label: t("transfer") }])
            ]}
            onChange={changeType}
          />
        )}
        {tip?.(Boolean(amount && amount > 0))}

        <div className="py-1 text-center">
          <label htmlFor="amount" className="text-xs text-muted-foreground">
            {t("amountIn", { currency: getCurrencySymbol(currencyCode) })}
          </label>
          <AmountInput
            id="amount"
            data-large=""
            autoFocus={!entryId}
            placeholder="0"
            className="h-16 border-0 bg-transparent px-0 text-center text-4xl font-semibold shadow-none hover:border-0 focus-visible:shadow-none"
            value={values.amount}
            onValueChange={(text) => change({ amount: text })}
          />
        </div>

        {isTransfer ? null : (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{t("category")}</legend>
            <div className="flex flex-wrap gap-2">
              {quick.map((category) => (
                <CategoryChip
                  key={category.id}
                  category={category}
                  isActive={category.id === values.categoryId}
                  onClick={() => change({ categoryId: category.id })}
                />
              ))}
              <Chip icon={Ellipsis} label={t("more")} onClick={() => setIsChoosingCategory(true)} />
            </div>
          </fieldset>
        )}
      </div>

      <div className="contents lg:grid lg:min-w-0 lg:content-start lg:gap-4">
        <div className="divide-y divide-border/70 rounded-xl border border-border/70 bg-card px-3.5">
          <AccountRow
            id="account"
            label={t(type === "income" ? "intoLabel" : "fromLabel")}
            icon={getAccountIcon(account?.type ?? "other")}
            accounts={accounts}
            value={values.accountId}
            onChange={(accountId) => change({ accountId })}
          />
          {isTransfer ? (
            <AccountRow
              id="toAccount"
              label={t("intoLabel")}
              icon={LogIn}
              accounts={accounts}
              value={values.toAccountId}
              onChange={(toAccountId) => change({ toAccountId })}
            />
          ) : null}
          <FieldRow id="day" icon={CalendarDays} label={t("date")}>
            <input
              id="day"
              type="date"
              value={values.day}
              onChange={(event) => change({ day: event.target.value })}
              className="min-h-10 rounded-md bg-transparent text-right text-sm font-medium"
            />
          </FieldRow>
          <FieldRow id="note" icon={AlignLeft} label={t("note")}>
            <input
              id="note"
              type="text"
              maxLength={140}
              autoComplete="off"
              placeholder={t("optionalField")}
              value={values.note}
              onChange={(event) => change({ note: event.target.value })}
              className="min-h-10 w-full min-w-0 rounded-md bg-transparent text-right text-sm font-medium placeholder:text-muted-foreground"
            />
          </FieldRow>
          {isTransfer ? (
            <FieldRow id="sourceFee" icon={Coins} label={t("fee")}>
              <AmountInput
                id="sourceFee"
                placeholder="0"
                value={values.sourceFee}
                onValueChange={(text) => change({ sourceFee: text })}
                className="h-10 border-0 bg-transparent px-0 text-right font-medium shadow-none"
              />
            </FieldRow>
          ) : null}
          {isTransfer && initial.destinationFee ? (
            <FieldRow id="destinationFee" icon={Coins} label={t("destinationFee")}>
              <AmountInput
                id="destinationFee"
                placeholder="0"
                value={values.destinationFee}
                onValueChange={(text) => change({ destinationFee: text })}
                className="h-10 border-0 bg-transparent px-0 text-right font-medium shadow-none"
              />
            </FieldRow>
          ) : null}
        </div>

        {/* Stays above the menu, so it never has to be looked for on a phone. */}
        <div className="sticky bottom-24 z-10 grid rounded-2xl bg-background lg:static">
          <Button type="submit" size="lg" isLoading={isSaving}>
            {t("save")}
          </Button>
        </div>
        {entryId ? (
          <Button type="button" size="lg" variant="ghost" className="text-danger" onClick={() => setIsDeleting(true)}>
            <Trash2 className="size-4" />
            {t("delete")}
          </Button>
        ) : null}
      </div>

      <ConfirmDialog
        open={isDeleting}
        title={t(isTransfer ? "deleteTransferQuestion" : "deleteTransactionQuestion")}
        body={t("deleteEntryBody")}
        confirmLabel={t("delete")}
        onConfirm={() => void handleDelete()}
        onClose={() => setIsDeleting(false)}
      />
      {isTransfer ? null : (
        <CategoryDialog
          open={isChoosingCategory}
          type={type}
          options={options}
          selectedId={values.categoryId}
          onChoose={(categoryId) => {
            change({ categoryId });
            setIsChoosingCategory(false);
          }}
          onClose={() => setIsChoosingCategory(false)}
        />
      )}
    </form>
  );
}

function FieldRow({ id, icon: Icon, label, children }: { id: string; icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 items-center gap-3 py-1">
      <Icon className="size-5 shrink-0 text-muted-foreground" />
      <label htmlFor={id} className="shrink-0 text-sm">
        {label}
      </label>
      <div className="flex min-w-0 flex-1 justify-end">{children}</div>
    </div>
  );
}

interface AccountRowProps {
  id: string;
  label: string;
  icon: LucideIcon;
  accounts: Account[];
  value: string;
  onChange: (id: string) => void;
}

function AccountRow({ id, label, icon, accounts, value, onChange }: AccountRowProps) {
  const { t } = useTranslation();
  const isKnown = accounts.some((account) => account.id === value);

  return (
    <FieldRow id={id} icon={icon} label={label}>
      <select
        id={id}
        value={isKnown ? value : ""}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 min-w-0 max-w-full cursor-pointer rounded-md bg-transparent text-right text-sm font-medium [&>option]:bg-card"
      >
        {isKnown ? null : <option value="">{t("chooseAccount")}</option>}
        {accounts.map((account) => (
          <option key={account.id} value={account.id}>
            {account.name}
          </option>
        ))}
      </select>
    </FieldRow>
  );
}

interface ChipProps {
  icon: LucideIcon;
  label: string;
  isActive?: boolean;
  onClick: () => void;
}

function Chip({ icon: Icon, label, isActive, onClick }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className={cn(
        "flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 text-sm transition-colors",
        isActive
          ? "border-primary bg-primary/10 font-medium text-primary"
          : "border-border bg-card hover:border-primary/40"
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className="min-w-0 break-words text-left">{label}</span>
    </button>
  );
}

function CategoryChip({ category, ...props }: { category: Category; isActive: boolean; onClick: () => void }) {
  return <Chip icon={getCategoryIcon(category.iconKey, category.type)} label={category.name} {...props} />;
}

interface CategoryDialogProps {
  open: boolean;
  type: "income" | "expense";
  options: Category[];
  selectedId: string;
  onChoose: (id: string) => void;
  onClose: () => void;
}

function CategoryDialog({ open, type, options, selectedId, onChoose, onClose }: CategoryDialogProps) {
  const { t } = useTranslation();
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  async function handleAdd() {
    const name = newName.trim();
    if (!name) return void toast.error(t("enterCategoryName"));
    const existing = options.find((category) => category.name.trim().toLowerCase() === name.toLowerCase());
    if (existing) return onChoose(existing.id);

    setIsAdding(true);
    try {
      const category = await categoriesRepository.createCategory({ name, type });
      setNewName("");
      onChoose(category.id);
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("chooseCategory")}</DialogTitle>
          <DialogDescription className="sr-only">{t("chooseCategoryBeforeSaving")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {options.map((category) => (
            <CategoryChip
              key={category.id}
              category={category}
              isActive={category.id === selectedId}
              onClick={() => onChoose(category.id)}
            />
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            // The dialog is drawn elsewhere but still sits inside the entry form.
            event.stopPropagation();
            void handleAdd();
          }}
        >
          <Input
            aria-label={t("categoryName")}
            placeholder={t("newCategory")}
            maxLength={40}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
          />
          <Button type="submit" variant="outline" className="h-11 shrink-0 text-primary" isLoading={isAdding}>
            <Plus className="size-4" />
            {t("navAdd")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
