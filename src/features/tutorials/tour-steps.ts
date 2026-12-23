import { ROUTES } from "@/routes/route-constants";
import type { TourStep } from "@/store/ui-store";

/** The mobile app stores the same tour under this id. */
export const TOUR_ID = "dashboard";
export const TOUR_LENGTH = 7;

interface TourStop {
  position: number;
  route: string;
  /** Matches a data-tour attribute on the page. */
  target: string;
  title: string;
  body: string;
  next: TourStep | null;
}

/** "record" has no stop: the tips sit inside the Add page while it is used. */
export const TOUR_STOPS: Partial<Record<TourStep, TourStop>> = {
  add: {
    position: 1,
    route: ROUTES.dashboard,
    target: "add",
    title: "tourAddTitle",
    body: "tourAddBody",
    next: "record"
  },
  balance: {
    position: 4,
    route: ROUTES.dashboard,
    target: "balance",
    title: "tourBalanceTitle",
    body: "tourBalanceBody",
    next: "history"
  },
  history: {
    position: 5,
    route: ROUTES.transactions,
    target: "history",
    title: "tourHistoryTitle",
    body: "tourHistoryBody",
    next: "analytics"
  },
  analytics: {
    position: 6,
    route: ROUTES.analytics,
    target: "analytics",
    title: "tourAnalyticsTitle",
    body: "tourAnalyticsBody",
    next: "settings"
  },
  settings: {
    position: 7,
    route: ROUTES.settings,
    target: "settings",
    title: "tourSettingsTitle",
    body: "tourSettingsBody",
    next: null
  }
};
