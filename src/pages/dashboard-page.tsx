import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { BudgetManager } from "@/components/budget/budget-manager";
import { Row, RowList, SectionTitle } from "@/components/data-display/row-list";
import { Stat } from "@/components/data-display/stat";
import { RecurringManager } from "@/components/recurring/recurring-manager";
import { dashboardRepository } from "@/db/repositories/dashboard-repository";
import { settingsPath } from "@/features/settings/settings-sections";
import { EntryRow } from "@/features/transactions/entry-row";
import { useSettings } from "@/hooks/use-settings";
import { getAccountIcon } from "@/lib/account-icons";
import { useLiveQuery } from "@/lib/live-query";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";
import { formatAmount, formatCurrency, formatDate } from "@/utils/formatting";

export function DashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const profile = useAuthStore((state) => state.profile);
  const snapshot = useLiveQuery(() => dashboardRepository.getSnapshot(), [settings?.userId]);
  const month = useMemo(() => formatDate(new Date(), { month: "long", year: "numeric" }), [t]);

  if (!settings || !snapshot) return <DashboardSkeleton label={t("loading")} />;

  const name = (settings.displayName || profile?.name || "").trim();
  const firstName = name.split(/\s+/)[0];
  const money = (value: number) => formatCurrency(value, settings.currencyCode);
  const leftThisMonth = snapshot.receivedThisMonth - snapshot.spentThisMonth;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <section
        data-tour="balance"
        className="rounded-3xl bg-gradient-to-br from-[#08867f] to-[#0a736d] p-5 text-white shadow-card"
      >
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-lg font-semibold leading-snug text-white">
              {firstName ? t("dashboardGreeting", { name: firstName }) : t("greetingNoName")}
            </h1>
            <p className="text-xs text-white/85 first-letter:uppercase">{month}</p>
          </div>
          <Link
            to={ROUTES.chat}
            aria-label={t("assistant")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <Sparkles className="size-[1.125rem]" />
          </Link>
          <Link
            to={settingsPath("profile")}
            aria-label={t("profile")}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15 text-base font-semibold uppercase hover:bg-white/25"
          >
            {firstName?.[0] ?? "M"}
          </Link>
        </div>

        <p className="mt-5 text-sm text-white/90">{t("currentBalance")}</p>
        <p className="mt-0.5 break-words text-3xl font-semibold tabular-nums">{money(snapshot.currentBalance)}</p>
        <p className="mt-1 text-xs text-white/85">{t("includesOpeningBalances")}</p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          {[
            { label: t("income"), value: snapshot.totalIncome },
            { label: t("expenses"), value: snapshot.totalExpenses }
          ].map((item) => (
            <div key={item.label} className="min-w-0 rounded-2xl bg-white/15 px-3.5 py-3">
              <p className="text-xs text-white/85">{item.label}</p>
              <p className="mt-1 break-words text-sm font-semibold tabular-nums">{formatAmount(item.value)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Stat label={t("spentToday")} value={formatAmount(snapshot.spentToday)} />
        {snapshot.receivedThisMonth > 0 ? (
          <Stat
            label={t("leftThisMonth")}
            value={formatAmount(leftThisMonth)}
            valueClassName={leftThisMonth < 0 ? "text-danger" : "text-primary"}
          />
        ) : (
          <Stat label={t("spentThisMonth")} value={formatAmount(snapshot.spentThisMonth)} />
        )}
      </div>

      <section>
        <SectionTitle action={<TextLink to={settingsPath("accounts")}>{t("edit")}</TextLink>}>
          {t("accounts")}
        </SectionTitle>
        <RowList>
          {snapshot.accounts.map((account) => (
            <Row
              key={account.id}
              icon={getAccountIcon(account.type)}
              title={account.name}
              value={formatAmount(account.currentBalance)}
              valueClassName={account.currentBalance < 0 ? "text-danger" : undefined}
              onClick={() => navigate(`${ROUTES.transactions}?account=${encodeURIComponent(account.id)}`)}
            />
          ))}
        </RowList>
      </section>

      <section>
        <SectionTitle
          action={snapshot.recent.length > 0 ? <TextLink to={ROUTES.transactions}>{t("seeAll")}</TextLink> : undefined}
        >
          {t("recent")}
        </SectionTitle>
        {snapshot.recent.length > 0 ? (
          <RowList>
            {snapshot.recent.map((item) => (
              <EntryRow key={item.id} item={item} showDay />
            ))}
          </RowList>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-5 text-center text-sm text-muted-foreground">
            {t("recentEmpty")}
          </p>
        )}
      </section>

      <BudgetManager compact />
      <RecurringManager compact />
    </div>
  );
}

function TextLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="rounded-md px-2 py-1.5 text-sm font-medium text-primary hover:underline">
      {children}
    </Link>
  );
}

function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="grid animate-pulse gap-4">
      <div className="h-60 rounded-3xl bg-primary/20" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 rounded-xl bg-muted" />
        <div className="h-16 rounded-xl bg-muted" />
      </div>
      <div className="h-32 rounded-xl bg-muted" />
    </div>
  );
}
