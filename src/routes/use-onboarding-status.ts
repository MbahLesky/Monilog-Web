import { useSettings } from "@/hooks/use-settings";
import { useAuthStore } from "@/store/auth-store";

export function useOnboardingStatus() {
  const settings = useSettings();
  const status = useAuthStore((state) => state.status);
  const isGuest = useAuthStore((state) => state.isGuest);
  const isInside = status === "signed_in" || isGuest;

  return {
    loading: status === "checking" || (isInside && !settings),
    complete: Boolean(settings?.onboardingComplete)
  };
}
