import type { ThemeMode } from "@/types";

export function applyTheme(themeMode: ThemeMode) {
  const isDark =
    themeMode === "dark" || (themeMode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", isDark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#020617" : "#F8FAFC");
}
