import { settingsRepository } from "@/db/repositories/settings-repository";
import { GUEST_USER_ID } from "@/lib/guest-db";
import { useLiveQuery } from "@/lib/live-query";
import { useAuthStore } from "@/store/auth-store";

/** This person's settings, or undefined until they belong to whoever is here now. */
export function useSettings() {
  const ownerId = useAuthStore((state) => state.user?.id ?? (state.isGuest ? GUEST_USER_ID : null));
  const settings = useLiveQuery(() => settingsRepository.getSettings(), [ownerId]);
  return settings && (settings.userId ?? null) === ownerId ? settings : undefined;
}
