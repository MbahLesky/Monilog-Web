import type { AppLanguage } from "@/types";

const STORAGE_KEY = "moniilog_language";

/** The language to use before an account's own choice is known. */
export function getDeviceLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "fr") return saved;
  } catch {
    // Storage is blocked: use the browser's language.
  }
  return navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function saveDeviceLanguage(language: AppLanguage) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}
