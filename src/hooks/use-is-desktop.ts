import { useSyncExternalStore } from "react";

/** The same width as Tailwind's `lg`, where the side menu replaces the bottom one. */
const QUERY = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** For layouts that show different things on a computer. Use `lg:` classes when only the arrangement changes. */
export function useIsDesktop() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
