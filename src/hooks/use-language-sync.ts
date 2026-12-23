import { useEffect } from "react";
import i18n from "@/i18n";
import { saveDeviceLanguage } from "@/i18n/device-language";
import { useSettings } from "@/hooks/use-settings";

// Keeps the active language in step with this person's own choice. Signed out,
// the settings fall back to the language of the device.
export function useLanguageSync() {
  const language = useSettings()?.language;

  useEffect(() => {
    if (!language) return;
    document.documentElement.lang = language;
    saveDeviceLanguage(language);
    if (i18n.language !== language) {
      void i18n.changeLanguage(language);
    }
  }, [language]);
}
