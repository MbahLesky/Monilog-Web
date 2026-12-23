import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { jsonBackupService } from "@/services/json-backup-service";

/** Render [fileInput] and call [restore] to let the person pick a backup. */
export function useRestoreBackup(onRestored?: () => void) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    try {
      await jsonBackupService.restoreBackup(await file.text());
      toast.success(t("backupRestored"));
      onRestored?.();
    } catch (error) {
      console.error("[Backup] Restore failed:", error);
      toast.error(t("webRestoreFailed"));
    }
  }

  return {
    restore: () => inputRef.current?.click(),
    fileInput: (
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label={t("restoreFromBackup")}
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    )
  };
}
