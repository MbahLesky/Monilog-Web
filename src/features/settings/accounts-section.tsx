import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Row, RowList } from "@/components/data-display/row-list";
import { AmountInput } from "@/components/forms/amount-input";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { getAccountIcon, guessAccountType } from "@/lib/account-icons";
import { useLiveQuery } from "@/lib/live-query";
import type { AccountBalanceSnapshot, AppSettings } from "@/types";
import { amountToText, parseAmountText } from "@/utils/amount-input";
import { formatAmount, getCurrencySymbol } from "@/utils/formatting";

export function AccountsSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation();
  const accounts = useLiveQuery(() => accountsRepository.listWithBalances(), [settings.userId]);
  const [editing, setEditing] = useState<AccountBalanceSnapshot | "new" | null>(null);

  if (!accounts) return null;

  return (
    <>
      <RowList>
        {accounts.map((account) => (
          <Row
            key={account.id}
            icon={getAccountIcon(account.type)}
            title={account.name}
            value={formatAmount(account.currentBalance)}
            valueClassName={account.currentBalance < 0 ? "text-danger" : undefined}
            onClick={() => setEditing(account)}
            opens
          />
        ))}
      </RowList>
      <Button variant="outline" size="lg" className="text-primary" onClick={() => setEditing("new")}>
        <Plus className="size-4" />
        {t("addAnotherAccount")}
      </Button>
      {editing ? (
        <AccountDialog
          account={editing === "new" ? null : editing}
          canDelete={accounts.length > 1}
          currencyCode={settings.currencyCode}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

interface AccountDialogProps {
  account: AccountBalanceSnapshot | null;
  canDelete: boolean;
  currencyCode: string;
  onClose: () => void;
}

function AccountDialog({ account, canDelete, currencyCode, onClose }: AccountDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(account?.name ?? "");
  const [balance, setBalance] = useState(account ? amountToText(account.currentBalance) : "");
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function save() {
    if (!name.trim()) return void toast.error(t("accountNeedsName"));
    const amount = balance ? parseAmountText(balance) : 0;
    if (amount === null || !Number.isFinite(amount)) return void toast.error(t("validBalanceError"));

    setIsSaving(true);
    try {
      if (!account) {
        await accountsRepository.createAccount({ name, type: guessAccountType(name), openingBalance: amount });
      } else {
        if (name.trim() !== account.name) await accountsRepository.updateAccount(account.id, { name });
        if (amount !== account.currentBalance) {
          await accountsRepository.setCurrentBalances([{ id: account.id, balance: amount }]);
        }
      }
      onClose();
    } catch {
      toast.error(t("saveFailed"));
      setIsSaving(false);
    }
  }

  async function remove() {
    if (!account) return;
    try {
      await accountsRepository.softDelete(account.id);
      onClose();
    } catch {
      toast.error(t("saveFailed"));
    }
  }

  return (
    <>
      <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{account?.name ?? t("addAnotherAccount")}</DialogTitle>
            <DialogDescription className="sr-only">{t("accounts")}</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <FieldShell label={t("accountName")} htmlFor="editAccountName">
              <Input
                id="editAccountName"
                maxLength={40}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </FieldShell>
            <FieldShell
              label={`${t("currentBalance")} (${getCurrencySymbol(currencyCode)})`}
              htmlFor="editAccountBalance"
            >
              <AmountInput
                id="editAccountBalance"
                placeholder="0"
                allowNegative
                value={balance}
                onValueChange={setBalance}
              />
            </FieldShell>
            <Button type="submit" size="lg" isLoading={isSaving}>
              {t("save")}
            </Button>
            {account && canDelete ? (
              <Button type="button" size="lg" variant="ghost" className="text-danger" onClick={() => setIsDeleting(true)}>
                {t("delete")}
              </Button>
            ) : null}
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={isDeleting}
        title={t("deleteNamed", { name: account?.name })}
        body={t("deleteAccountBody")}
        confirmLabel={t("delete")}
        onConfirm={() => void remove()}
        onClose={() => setIsDeleting(false)}
      />
    </>
  );
}
