import { ChartNoAxesColumn, House, Plus, ReceiptText, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, Outlet } from "react-router-dom";
import { GuestRecordsDialog } from "@/components/layout/guest-records-dialog";
import { BrandLogo } from "@/components/navigation/brand-logo";
import { Button } from "@/components/ui/button";
import { AppTour } from "@/features/tutorials/app-tour";
import { useDailyReminder } from "@/hooks/use-daily-reminder";
import { useNetworkStatus } from "@/hooks/use-network-status";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";

// The same five places as the mobile app, with Add in the middle.
const PAGES = [
  { label: "navHome", icon: House, to: ROUTES.dashboard },
  { label: "history", icon: ReceiptText, to: ROUTES.transactions },
  { label: "analytics", icon: ChartNoAxesColumn, to: ROUTES.analytics },
  { label: "settings", icon: Settings, to: ROUTES.settings }
];

export function AppShell() {
  const { t } = useTranslation();
  const isOnline = useNetworkStatus();
  const isGuest = useAuthStore((state) => state.isGuest);
  useDailyReminder();

  return (
    <div className="min-h-dvh lg:flex">
      <AppTour />
      <GuestRecordsDialog />

      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-6 border-r border-border/70 bg-card/75 px-4 py-5 lg:flex">
        <BrandLogo />
        <Button asChild size="lg">
          <Link to={ROUTES.addTransaction} data-tour="add">
            <Plus className="size-5" />
            {t("navAdd")}
          </Link>
        </Button>
        <nav className="grid gap-1" aria-label={t("mainMenu")}>
          {PAGES.map((page) => (
            <NavLink
              key={page.to}
              to={page.to}
              end={page.to === ROUTES.transactions}
              className={({ isActive }) =>
                cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors",
                  isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                )
              }
            >
              <page.icon className="size-5" />
              {t(page.label)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="min-w-0 flex-1 pb-28 lg:pb-8">
        {!isOnline && !isGuest ? (
          <p role="status" className="bg-warning/20 px-5 py-2 text-center text-sm">
            {t("offlineNotice")}
          </p>
        ) : null}
        <div className="mx-auto w-full max-w-2xl px-5 py-4 lg:max-w-7xl lg:px-8 2xl:max-w-[96rem] lg:py-8">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label={t("mainMenu")}
        className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-3xl border border-border/60 bg-card px-1 pb-1.5 pt-1.5 shadow-card lg:hidden"
      >
        {PAGES.slice(0, 2).map((page) => (
          <BottomLink key={page.to} {...page} />
        ))}
        <Link
          to={ROUTES.addTransaction}
          data-tour="add"
          className="flex min-w-0 flex-col items-center gap-0.5 rounded-2xl text-[11px] font-medium text-muted-foreground"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Plus className="size-5" />
          </span>
          {t("navAdd")}
        </Link>
        {PAGES.slice(2).map((page) => (
          <BottomLink key={page.to} {...page} />
        ))}
      </nav>
    </div>
  );
}

function BottomLink({ label, icon: Icon, to }: (typeof PAGES)[number]) {
  const { t } = useTranslation();
  return (
    <NavLink
      to={to}
      end={to === ROUTES.transactions}
      className={({ isActive }) =>
        cn(
          "flex min-w-0 flex-col items-center justify-end gap-1 pb-0.5 text-[11px] font-medium",
          isActive ? "text-primary [&>span:first-child]:bg-primary/10" : "text-muted-foreground"
        )
      }
    >
      <span className="flex h-8 w-14 max-w-full items-center justify-center rounded-full">
        <Icon className="size-5" />
      </span>
      <span className="max-w-full truncate max-[359px]:text-[10px] max-[359px]:tracking-tight">{t(label)}</span>
    </NavLink>
  );
}
