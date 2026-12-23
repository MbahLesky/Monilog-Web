import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import monilogLogo from "@/assets/logo/monilog-icon.png";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { saveDeviceLanguage } from "@/i18n/device-language";
import { APP_NAME } from "@/lib/constants";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";
import type { AppLanguage } from "@/types";

export function WelcomePage() {
  const { t, i18n } = useTranslation();
  const continueAsGuest = useAuthStore((state) => state.continueAsGuest);
  const [isStarting, setIsStarting] = useState(false);

  function chooseLanguage(language: AppLanguage) {
    saveDeviceLanguage(language);
    document.documentElement.lang = language;
    void i18n.changeLanguage(language);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-8 pt-5 sm:justify-center">
      <Segmented
        className="self-end"
        label={t("language")}
        value={i18n.language === "fr" ? "fr" : "en"}
        options={[
          { value: "en", label: "English" },
          { value: "fr", label: "Français" }
        ]}
        onChange={chooseLanguage}
      />

      <div className="flex flex-1 flex-col items-center justify-center py-10 text-center sm:flex-none sm:py-14">
        <img src={monilogLogo} alt={APP_NAME} className="size-28 object-contain" />
        <h1 className="mt-6 text-balance text-2xl font-semibold leading-tight">{t("welcomeTitle")}</h1>
        <p className="mt-2 text-balance text-sm text-muted-foreground">{t("welcomeSubtitle")}</p>
      </div>

      <div className="grid gap-3">
        <Button asChild size="lg">
          <Link to={ROUTES.register}>{t("welcomeCreateAccount")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to={ROUTES.login}>{t("welcomeHaveAccount")}</Link>
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="text-primary"
          isLoading={isStarting}
          onClick={() => {
            setIsStarting(true);
            void continueAsGuest().catch(() => setIsStarting(false));
          }}
        >
          {t("welcomeNoAccount")}
        </Button>
      </div>
    </main>
  );
}
