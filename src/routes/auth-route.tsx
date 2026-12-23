import { Navigate, Outlet, useLocation } from "react-router-dom";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";
import { useOnboardingStatus } from "@/routes/use-onboarding-status";
import { SessionRestorePage } from "@/pages/session-restore-page";

export function AuthRoute() {
  const { pathname } = useLocation();
  const status = useAuthStore((state) => state.status);
  const isGuest = useAuthStore((state) => state.isGuest);
  const { loading, complete } = useOnboardingStatus();

  if (status === "checking" || loading) {
    return <SessionRestorePage />;
  }

  // Guests may still open log-in and create-account to keep their records.
  if (status === "signed_in" || (isGuest && pathname === ROUTES.welcome)) {
    return <Navigate to={complete ? ROUTES.dashboard : firstSetupRoute(isGuest)} replace />;
  }

  return <Outlet />;
}

/** Guests aren't asked for a name. */
export function firstSetupRoute(isGuest: boolean) {
  return isGuest ? ROUTES.onboardingCurrency : ROUTES.onboardingName;
}
