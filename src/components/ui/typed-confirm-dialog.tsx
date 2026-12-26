import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { FieldShell } from "@/components/forms/field-shell";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { jsonBackupService } from "@/services/json-backup-service";

interface TypedConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  /** What the person has to type before the button works. */
  word: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Asks twice before erasing for good: offers a backup, then wants a word typed. */
export function TypedConfirmDialog(props: TypedConfirmDialogProps) {
  return (
    <AlertDialog open={props.open} onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <AlertDialogContent>
        <TypedConfirmForm {...props} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function TypedConfirmForm({ title, body, word, confirmLabel, onConfirm }: TypedConfirmDialogProps) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState("");
  const [isErasing, setIsErasing] = useState(false);
  const isMatch = typed.trim().toUpperCase() === word;

  async function backUp() {
    try {
      await jsonBackupService.createBackup();
      toast.success(t("backupCreated"));
    } catch {
      toast.error(t("backupFailed"));
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!isMatch || isErasing) return;
        setIsErasing(true);
        void onConfirm().finally(() => setIsErasing(false));
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>{body}</AlertDialogDescription>
      </AlertDialogHeader>
      <Button type="button" variant="outline" onClick={() => void backUp()}>
        {t("backupFirst")}
      </Button>
      <FieldShell label={t("typeToConfirm", { word })} htmlFor="confirmWord">
        <Input
          id="confirmWord"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </FieldShell>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isErasing}>{t("cancel")}</AlertDialogCancel>
        <Button type="submit" variant="danger" disabled={!isMatch} isLoading={isErasing}>
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </form>
  );
}
