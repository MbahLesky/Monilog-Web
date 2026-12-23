import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { SetupPage } from "@/features/onboarding/setup-page";
import { useSettings } from "@/hooks/use-settings";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { ROUTES } from "@/routes/route-constants";
import { notificationService } from "@/services/notification-service";
import { trackEvent } from "@/services/telemetry-service";
import { useUiStore } from "@/store/ui-store";
import { TOUR_ID } from "@/features/tutorials/tour-steps";

export function OnboardingReminderPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const setTourStep = useUiStore((state) => state.setTourStep);
  const [time, setTime] = useState("20:00");
  const [saving, setSaving] = useState<"on" | "off" | null>(null);

  async function finish(enabled: boolean) {
    setSaving(enabled ? "on" : "off");
    try {
      if (enabled && notificationService.getPermissionState() === "default") {
        await notificationService.requestPermission();
      }
      await settingsRepository.updateNotificationPreferences({ enabled, reminderTime: time || "20:00" });

      const isFirstTime = !settings?.tutorialCompletedIds.includes(TOUR_ID);
      await settingsRepository.setOnboardingComplete(true);
      trackEvent(ANALYTICS_EVENTS.onboardingStepCompleted, { step: "reminder" });
      trackEvent(ANALYTICS_EVENTS.onboardingCompleted, { reminders_enabled: enabled });
      if (isFirstTime) setTourStep("add");
      navigate(ROUTES.dashboard, { replace: true });
    } catch {
      toast.error(t("saveFailed"));
      setSaving(null);
    }
  }

  return (
    <SetupPage
      step="reminder"
      title={t("setupReminderTitle")}
      subtitle={t("webReminderSubtitle")}
      onBack={() => navigate(ROUTES.onboardingBalances)}
      onSubmit={() => finish(true)}
      footer={
        <>
          <Button type="submit" size="lg" isLoading={saving === "on"} disabled={saving !== null}>
            {t("turnOnReminder")}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="ghost"
            className="text-primary"
            isLoading={saving === "off"}
            disabled={saving !== null}
            onClick={() => void finish(false)}
          >
            {t("notNow")}
          </Button>
        </>
      }
    >
      <FieldShell label={t("remindMeAt")} htmlFor="reminderTime">
        <Input id="reminderTime" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
      </FieldShell>
    </SetupPage>
  );
}
