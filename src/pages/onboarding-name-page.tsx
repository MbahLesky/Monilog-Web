import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/features/auth/auth-page";
import { SetupPage } from "@/features/onboarding/setup-page";
import { useSettings } from "@/hooks/use-settings";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { ROUTES } from "@/routes/route-constants";
import { trackEvent } from "@/services/telemetry-service";
import { useAuthStore } from "@/store/auth-store";

export function OnboardingNamePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const profileName = useAuthStore((state) => state.profile?.name);
  const saveName = useAuthStore((state) => state.saveName);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  // Google already told us the name: it only needs a look.
  const name = typedName ?? (settings?.displayName || profileName || "");

  async function handleSubmit() {
    if (!name.trim()) {
      setError(t("nameRequired"));
      return;
    }
    setIsSaving(true);
    try {
      await saveName(name);
      trackEvent(ANALYTICS_EVENTS.onboardingStepCompleted, { step: "name" });
      navigate(ROUTES.onboardingCurrency);
    } catch {
      setError(t("saveFailed"));
      setIsSaving(false);
    }
  }

  return (
    <SetupPage
      step="name"
      title={t("setupNameTitle")}
      subtitle={t("setupNameSubtitle")}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" size="lg" isLoading={isSaving}>
          {t("continueAction")}
        </Button>
      }
    >
      <FieldShell label={t("setupNameLabel")} htmlFor="name">
        <Input
          id="name"
          autoFocus
          autoComplete="given-name"
          maxLength={60}
          placeholder={t("nameHint")}
          value={name}
          hasError={Boolean(error)}
          onChange={(event) => {
            setTypedName(event.target.value);
            setError(null);
          }}
        />
      </FieldShell>
      {error ? <FormMessage tone="error">{error}</FormMessage> : null}
    </SetupPage>
  );
}
