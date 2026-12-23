import { Navigate, Outlet } from "react-router-dom";
import { ROUTES } from "@/routes/route-constants";
import { firstSetupRoute } from "@/routes/auth-route";
import { useAuthStore } from "@/store/auth-store";
import { useOnboardingStatus } from "@/routes/use-onboarding-status";
import { SessionRestorePage } from "@/pages/session-restore-page";

export function ProtectedRoute() {
  const status = useAuthStore((state) => state.status);
  const isGuest = useAuthStore((state) => state.isGuest);
  const isRecoveringPassword = useAuthStore((state) => state.isRecoveringPassword);
  const { loading, complete } = useOnboardingStatus();

  if (loading) {
    return <SessionRestorePage />;
  }

  if (isRecoveringPassword) {
    return <Navigate to={ROUTES.resetPassword} replace />;
  }

  if (status !== "signed_in" && !isGuest) {
    return <Navigate to={ROUTES.welcome} replace />;
  }

  if (!complete) {
    return <Navigate to={firstSetupRoute(isGuest)} replace />;
  }

  return <Outlet />;
}
