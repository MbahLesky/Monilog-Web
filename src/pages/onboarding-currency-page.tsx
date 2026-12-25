import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CurrencyList } from "@/components/forms/currency-list";
import { Button } from "@/components/ui/button";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { SetupPage } from "@/features/onboarding/setup-page";
import { useSettings } from "@/hooks/use-settings";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { DEFAULT_CURRENCY } from "@/lib/constants";
import { ROUTES } from "@/routes/route-constants";
import { trackEvent } from "@/services/telemetry-service";
import { useAuthStore } from "@/store/auth-store";

export function OnboardingCurrencyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const isGuest = useAuthStore((state) => state.isGuest);
  const leaveGuestMode = useAuthStore((state) => state.leaveGuestMode);
  const [choice, setChoice] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const currency = choice ?? settings?.currencyCode ?? DEFAULT_CURRENCY;

  async function handleSubmit() {
    setIsSaving(true);
    try {
      await settingsRepository.setCurrency(currency);
      trackEvent(ANALYTICS_EVENTS.onboardingStepCompleted, { step: "currency", currency });
      navigate(ROUTES.onboardingBalances);
    } catch {
      toast.error(t("saveFailed"));
      setIsSaving(false);
    }
  }

  return (
    <SetupPage
      step="currency"
      title={t("setupCurrencyTitle")}
      subtitle={t("setupCurrencySubtitle")}
      onBack={() => (isGuest ? leaveGuestMode() : navigate(ROUTES.onboardingName))}
      onSubmit={handleSubmit}
      footer={
        <Button type="submit" size="lg" isLoading={isSaving}>
          {t("continueAction")}
        </Button>
      }
    >
      <CurrencyList value={currency} onChange={setChoice} />
    </SetupPage>
  );
}
