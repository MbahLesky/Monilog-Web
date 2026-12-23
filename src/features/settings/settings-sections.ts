import { ROUTES } from "@/routes/route-constants";

export const SETTINGS_SECTIONS = [
  "profile",
  "accounts",
  "categories",
  "currency",
  "budgets",
  "repeating",
  "reminder",
  "whatsapp",
  "look",
  "data",
  "help"
] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export function settingsPath(section: SettingsSection) {
  return `${ROUTES.settings}?section=${section}`;
}
