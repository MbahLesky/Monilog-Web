import { useEffect, type ReactNode } from "react";
import { useSettings } from "@/hooks/use-settings";
import type { ThemeMode } from "@/types";

const STORAGE_KEY = "moniilog_theme";

function getSavedTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage is blocked: follow the device.
  }
  return "system";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const settings = useSettings();
  // The last theme used here avoids a flash while the account loads.
  const themeMode = settings?.userId ? settings.themeMode : getSavedTheme();

  useEffect(() => {
    const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const isDark = themeMode === "dark" || (themeMode === "system" && darkQuery.matches);
      document.documentElement.classList.toggle("dark", isDark);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", isDark ? "#020617" : "#F8FAFC");
    };

    apply();
    try {
      localStorage.setItem(STORAGE_KEY, themeMode);
    } catch {
      // Not saved: the account's theme is applied again on the next visit.
    }
    darkQuery.addEventListener("change", apply);
    return () => darkQuery.removeEventListener("change", apply);
  }, [themeMode]);

  return children;
}
