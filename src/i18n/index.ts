import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/i18n/locales/en.json";
import fr from "@/i18n/locales/fr.json";
import { getDeviceLanguage } from "@/i18n/device-language";

// English and French, like the mobile app. useLanguageSync switches to the
// person's own choice once their settings load.
void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr }
  },
  lng: getDeviceLanguage(),
  fallbackLng: "en",
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false }
});

export default i18n;
