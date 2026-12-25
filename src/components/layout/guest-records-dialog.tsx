import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth-store";

/** Someone who recorded without an account logged in to one that has its own records. */
export function GuestRecordsDialog() {
  const { t } = useTranslation();
  const isOpen = useAuthStore((state) => state.hasGuestRecordsToAdd);
  const settle = useAuthStore((state) => state.settleGuestRecords);
  const [busy, setBusy] = useState<"add" | "leave" | null>(null);

  async function choose(add: boolean) {
    setBusy(add ? "add" : "leave");
    try {
      await settle(add);
      if (add) toast.success(t("guestRecordsAdded"));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <AlertDialog open={isOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("guestRecordsTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("guestRecordsBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button
            variant="ghost"
            className="text-danger"
            isLoading={busy === "leave"}
            disabled={busy !== null}
            onClick={() => void choose(false)}
          >
            {t("guestRecordsLeave")}
          </Button>
          <Button isLoading={busy === "add"} disabled={busy !== null} onClick={() => void choose(true)}>
            {t("guestRecordsAdd")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
