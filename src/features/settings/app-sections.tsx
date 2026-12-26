import { useState } from "react";
import { toast } from "sonner";
import { ArrowRightLeft, DatabaseBackup, FileDown, FileUp, History, PencilLine, PlayCircle, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Row, RowList } from "@/components/data-display/row-list";
import { CurrencyList } from "@/components/forms/currency-list";
import { FieldShell } from "@/components/forms/field-shell";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { TypedConfirmDialog } from "@/components/ui/typed-confirm-dialog";
import { eraseRepository } from "@/db/repositories/erase-repository";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { useRestoreBackup } from "@/features/import-export/use-restore-backup";
import i18n from "@/i18n";
import { useLiveQuery } from "@/lib/live-query";
import { applyTheme } from "@/lib/theme";
import { ROUTES } from "@/routes/route-constants";
import { jsonBackupService } from "@/services/json-backup-service";
import { notificationService } from "@/services/notification-service";
import { useAuthStore } from "@/store/auth-store";
import { useUiStore } from "@/store/ui-store";
import type { AppLanguage, AppSettings, ThemeMode } from "@/types";

type Updates = Parameters<typeof settingsRepository.updateSettings>[0];

function useSaveSettings() {
  const { t } = useTranslation();
  return (updates: Updates) => {
    settingsRepository.updateSettings(updates).catch(() => toast.error(t("saveFailed")));
  };
}

export function CurrencySection({ settings }: { settings: AppSettings }) {
  const save = useSaveSettings();
  return <CurrencyList value={settings.currencyCode} onChange={(currencyCode) => save({ currencyCode })} />;
}

export function LookSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState<Partial<Pick<AppSettings, "language" | "themeMode">>>({});
  const language = choice.language ?? settings.language;
  const themeMode = choice.themeMode ?? settings.themeMode;

  // The app changes at once. Saving to the account can take a while on a slow connection.
  async function choose(updates: typeof choice) {
    setChoice((current) => ({ ...current, ...updates }));
    if (updates.language) void i18n.changeLanguage(updates.language);
    if (updates.themeMode) applyTheme(updates.themeMode);
    try {
      await settingsRepository.updateSettings(updates);
    } catch {
      toast.error(t("saveFailed"));
      setChoice({});
      void i18n.changeLanguage(settings.language);
      applyTheme(settings.themeMode);
    }
  }

  return (
    <>
      <div className="grid gap-2">
        <p className="text-sm font-medium">{t("language")}</p>
        <Segmented<AppLanguage>
          label={t("language")}
          value={language}
          options={[
            { value: "en", label: "English" },
            { value: "fr", label: "Français" }
          ]}
          onChange={(language) => void choose({ language })}
        />
      </div>
      <div className="grid gap-2">
        <p className="text-sm font-medium">{t("theme")}</p>
        <Segmented<ThemeMode>
          label={t("theme")}
          value={themeMode}
          options={[
            { value: "light", label: t("light") },
            { value: "dark", label: t("dark") },
            { value: "system", label: t("system") }
          ]}
          onChange={(themeMode) => void choose({ themeMode })}
        />
      </div>
    </>
  );
}

export function ReminderSection() {
  const { t } = useTranslation();
  const reminder = useLiveQuery(() => settingsRepository.getNotificationPreferences(), []);
  if (!reminder) return null;

  async function toggle(enabled: boolean) {
    if (enabled) {
      const permission = await notificationService.requestPermission();
      if (permission !== "granted") toast.info(t("notificationsBlocked"));
    }
    await settingsRepository.updateNotificationPreferences({ enabled });
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">{t("webReminderSubtitle")}</p>
      <RowList>
        <Row title={t("dailyReminder")}>
          <Switch
            aria-label={t("dailyReminder")}
            checked={reminder.enabled}
            onCheckedChange={(enabled) => void toggle(enabled)}
          />
        </Row>
      </RowList>
      {reminder.enabled ? (
        <FieldShell label={t("remindMeAt")} htmlFor="reminderTime">
          <Input
            id="reminderTime"
            type="time"
            value={reminder.reminderTime ?? "20:00"}
            onChange={(event) => {
              if (event.target.value) {
                void settingsRepository.updateNotificationPreferences({ reminderTime: event.target.value });
              }
            }}
          />
        </FieldShell>
      ) : null}
    </>
  );
}

export function DataSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { restore, fileInput } = useRestoreBackup();
  const isSignedIn = useAuthStore((state) => Boolean(state.user));
  const [isResetting, setIsResetting] = useState(false);

  async function resetData() {
    try {
      await eraseRepository.resetMyData();
      setIsResetting(false);
      toast.success(t("resetDone"));
    } catch {
      toast.error(t("eraseFailed"));
    }
  }

  async function backUp() {
    try {
      await jsonBackupService.createBackup();
      toast.success(t("backupCreated"));
    } catch {
      toast.error(t("backupFailed"));
    }
  }

  return (
    <>
      <RowList>
        <Row
          icon={FileUp}
          title={t("importRecords")}
          subtitle={t("importRecordsSubtitle")}
          onClick={() => navigate(ROUTES.importData)}
          opens
        />
        <Row
          icon={FileDown}
          title={t("exportPdfCsv")}
          subtitle={t("exportPdfCsvSubtitle")}
          onClick={() => navigate(ROUTES.exportData)}
          opens
        />
      </RowList>
      <RowList>
        <Row
          icon={DatabaseBackup}
          title={t("createBackup")}
          subtitle={t("webBackupSubtitle")}
          onClick={() => void backUp()}
        />
        <Row icon={History} title={t("restoreFromBackup")} subtitle={t("webRestoreSubtitle")} onClick={restore} />
      </RowList>
      <RowList>
        <Row
          icon={RotateCcw}
          title={t("resetData")}
          subtitle={t("resetDataSubtitle")}
          onClick={() => setIsResetting(true)}
          isDanger
        />
      </RowList>
      {fileInput}
      <TypedConfirmDialog
        open={isResetting}
        title={t("resetDataTitle")}
        body={t(isSignedIn ? "resetDataBody" : "resetDataGuestBody")}
        word={t("resetWord")}
        confirmLabel={t("resetData")}
        onConfirm={resetData}
        onClose={() => setIsResetting(false)}
      />
    </>
  );
}

export function HelpSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setTourStep = useUiStore((state) => state.setTourStep);

  return (
    <>
      <RowList>
        <Row
          icon={PlayCircle}
          title={t("takeTour")}
          subtitle={t("takeTourSubtitle")}
          onClick={() => {
            setTourStep("add");
            navigate(ROUTES.dashboard);
          }}
          opens
        />
      </RowList>
      <RowList>
        <Row icon={PencilLine} title={t("webHelpEdit")} />
        <Row icon={ArrowRightLeft} title={t("webHelpTransfer")} />
      </RowList>
    </>
  );
}
