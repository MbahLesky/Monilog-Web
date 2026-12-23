import { Navigate } from "react-router-dom";
import { ROUTES } from "@/routes/route-constants";

/** The dashboard's guard sends everyone to the right first page. */
export function RootRedirect() {
  return <Navigate to={ROUTES.dashboard} replace />;
}
