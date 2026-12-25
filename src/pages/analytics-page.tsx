import { useMemo, useState } from "react";
import { parseISO } from "date-fns";
import { ArrowRightLeft, Lightbulb, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RowIcon, RowList, SectionTitle } from "@/components/data-display/row-list";
import { DateFields } from "@/components/forms/date-fields";
import { FieldShell } from "@/components/forms/field-shell";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { historyRepository } from "@/db/repositories/history-repository";
import { BarChart } from "@/features/analytics/bar-chart";
import {
  TRANSFER_FEE,
  biggestIncrease,
  buildSpendingReport,
  canCompare,
  type CategorySpending,
  type ReportPeriod,
  type SpendingBar,
  type SpendingReport
} from "@/features/analytics/spending-report";
import { EntryRow } from "@/features/transactions/entry-row";
import { useSettings } from "@/hooks/use-settings";
import { getCategoryIcon } from "@/lib/category-icons";
import { useLiveQuery } from "@/lib/live-query";
import { cn } from "@/lib/utils";
import type { Account } from "@/types";
import { formatAmount, formatCurrency, formatDate } from "@/utils/formatting";

const SHOWN_CATEGORIES = 5;

interface Filters {
  accountId: string;
  start: string;
  end: string;
}

const NO_FILTERS: Filters = { accountId: "", start: "", end: "" };

export function AnalyticsPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const [chosenPeriod, setChosenPeriod] = useState<Exclude<ReportPeriod, "custom">>("month");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [isFiltering, setIsFiltering] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const data = useLiveQuery(async () => {
    const [items, accounts] = await Promise.all([historyRepository.listAll(), accountsRepository.listActive()]);
    return { items, accounts };
  }, [settings?.userId]);

  const period: ReportPeriod = filters.start && filters.end ? "custom" : chosenPeriod;
  const report = useMemo(
    () =>
      data
        ? buildSpendingReport({
            period,
            now: new Date(),
            items: data.items,
            accountId: filters.accountId || null,
            customStart: filters.start ? parseISO(filters.start) : undefined,
            customEnd: filters.end ? parseISO(filters.end) : undefined
          })
        : null,
    [data, period, filters]
  );

  const hasFilters = Boolean(filters.accountId || period === "custom");
  const nameOf = (category: CategorySpending) =>
    category.name === TRANSFER_FEE ? t("transferFee") : category.name || t("noCategory");
  const money = (value: number) => formatCurrency(value, settings?.currencyCode);
  const opened = report?.categories.find((category) => category.name === openCategory);
  const account = data?.accounts.find((item) => item.id === filters.accountId);

  return (
    <PageShell
      title={t("analytics")}
      action={
        <Button
          variant="outline"
          size="icon"
          className={cn("rounded-xl", hasFilters && "border-primary bg-primary/10 text-primary")}
          aria-label={t("filterAnalytics")}
          title={t("filterAnalytics")}
          onClick={() => setIsFiltering(true)}
        >
          <SlidersHorizontal className="size-5" />
        </Button>
      }
    >
      <div data-tour="analytics" className="lg:max-w-md">
        <Segmented
          label={t("analytics")}
          value={period}
          options={[
            { value: "week", label: t("periodWeek") },
            { value: "month", label: t("periodMonth") },
            { value: "year", label: t("periodYear") }
          ]}
          onChange={(next) => {
            setChosenPeriod(next as typeof chosenPeriod);
            setFilters((current) => ({ ...current, start: "", end: "" }));
          }}
        />
      </div>

      {hasFilters ? (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">{account?.name ?? t("allAccounts")}</span>
          <button
            type="button"
            className="py-1 font-medium text-primary hover:underline"
            onClick={() => setFilters(NO_FILTERS)}
          >
            {t("resetFilters")}
          </button>
        </div>
      ) : null}

      {data && report && settings ? (
        data.items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-8 text-center text-sm text-muted-foreground">
            {t("analyticsEmpty")}
          </p>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6">
            <Summary report={report} money={money} />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 empty:hidden">
              {report.categories.length > 0 ? (
                <section>
                  <SectionTitle>{t("whereItWent")}</SectionTitle>
                  <RowList>
                    {report.categories.slice(0, showsAll ? undefined : SHOWN_CATEGORIES).map((category) => (
                      <CategoryRow
                        key={category.name}
                        category={category}
                        name={nameOf(category)}
                        onClick={() => setOpenCategory(category.name)}
                      />
                    ))}
                  </RowList>
                  {report.categories.length > SHOWN_CATEGORIES ? (
                    <Button variant="ghost" className="mt-1 w-full text-primary" onClick={() => setShowsAll(!showsAll)}>
                      {t(showsAll ? "showLess" : "showAll")}
                    </Button>
                  ) : null}
                </section>
              ) : null}

              <Insight report={report} nameOf={nameOf} />
            </div>
          </div>
        )
      ) : (
        <div role="status" aria-label={t("loading")} className="h-64 animate-pulse rounded-xl bg-muted" />
      )}

      <FilterDialog
        key={String(isFiltering)}
        open={isFiltering}
        accounts={data?.accounts ?? []}
        filters={filters}
        onApply={(next) => {
          setFilters(next);
          setIsFiltering(false);
        }}
        onClose={() => setIsFiltering(false)}
      />

      <Dialog open={Boolean(opened)} onOpenChange={(isOpen) => !isOpen && setOpenCategory(null)}>
        {opened ? (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{nameOf(opened)}</DialogTitle>
              <DialogDescription>{money(opened.total)}</DialogDescription>
            </DialogHeader>
            <RowList>
              {opened.entries.map((item) => (
                <EntryRow key={item.id} item={item} showDay />
              ))}
            </RowList>
          </DialogContent>
        ) : null}
      </Dialog>
    </PageShell>
  );
}

const COMPARE_KEYS: Record<ReportPeriod, { less: string; more: string }> = {
  week: { less: "lessThanLastWeek", more: "moreThanLastWeek" },
  month: { less: "lessThanLastMonth", more: "moreThanLastMonth" },
  year: { less: "lessThanLastYear", more: "moreThanLastYear" },
  custom: { less: "lessThanBefore", more: "moreThanBefore" }
};

function Summary({ report, money }: { report: SpendingReport; money: (value: number) => string }) {
  const { t } = useTranslation();
  const change = report.spent - report.previousSpent;
  const keys = COMPARE_KEYS[report.period];
  const shortDay = (date: Date) => formatDate(date, { day: "numeric", month: "short" });

  const title =
    report.period === "week"
      ? t("spentThisWeek")
      : report.period === "custom"
        ? t("spentBetween", { start: shortDay(report.start), end: shortDay(report.end) })
        : t("spentInPeriodSoFar", {
            period: formatDate(report.start, report.period === "month" ? { month: "long" } : { year: "numeric" })
          });

  const figures = [
    { label: t("income"), value: report.received },
    { label: t("averagePerDay"), value: Math.round(report.averagePerDay) },
    ...(report.estimate !== null
      ? [{ label: t("likelyBy", { date: shortDay(report.end) }), value: Math.round(report.estimate) }]
      : [])
  ];

  function barLabel(bar: SpendingBar) {
    const days = bar.end.getTime() - bar.start.getTime();
    if (report.period === "week") return formatDate(bar.start, { weekday: "short" });
    if (report.period === "month") {
      return days === 0 ? String(bar.start.getDate()) : `${bar.start.getDate()}–${bar.end.getDate()}`;
    }
    if (report.period === "year") return formatDate(bar.start, { month: "narrow" });
    if (report.bars.length > 1 && days > 40 * 86_400_000) return String(bar.start.getFullYear());
    return shortDay(bar.start);
  }

  return (
    <section className="rounded-xl border border-border/70 bg-card p-3.5 lg:p-5">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="mt-0.5 break-words text-2xl font-semibold tabular-nums">{money(report.spent)}</p>
      {canCompare(report) ? (
        <p className={cn("text-xs font-medium", change > 0 ? "text-danger" : "text-primary")}>
          {change === 0
            ? t("sameAsBefore")
            : t(change < 0 ? keys.less : keys.more, { amount: formatAmount(Math.abs(change)) })}
        </p>
      ) : null}
      <div className="mt-3">
        {report.spent > 0 ? (
          <BarChart title={title} bars={report.bars} labelOf={barLabel} />
        ) : (
          <p className="py-4 text-center text-sm text-muted-foreground">{t("nothingSpent")}</p>
        )}
      </div>
      <dl className="mt-3 flex gap-3 border-t border-border/70 pt-2.5">
        {figures.map((figure) => (
          <div key={figure.label} className="flex min-w-0 flex-1 flex-col justify-between">
            <dt className="text-[11px] leading-tight text-muted-foreground">{figure.label}</dt>
            <dd className="mt-0.5 break-words text-[13px] font-semibold tabular-nums">{formatAmount(figure.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CategoryRow({ category, name, onClick }: { category: CategorySpending; name: string; onClick: () => void }) {
  const percent = Math.round(category.share * 100);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 py-2 text-left transition-colors hover:text-primary"
    >
      <RowIcon icon={category.name === TRANSFER_FEE ? ArrowRightLeft : getCategoryIcon(category.iconKey, "expense")} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2 text-sm">
          <span className="min-w-0 flex-1 break-words">{name}</span>
          <span className="font-semibold tabular-nums">{formatAmount(category.total)}</span>
          <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
            {percent < 1 ? "<1" : percent}%
          </span>
        </span>
        <span className="mt-1 block h-1 overflow-hidden rounded-full bg-foreground/10">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(1, percent)}%` }} />
        </span>
      </span>
    </button>
  );
}

function Insight({ report, nameOf }: { report: SpendingReport; nameOf: (category: CategorySpending) => string }) {
  const { t } = useTranslation();
  const grown = biggestIncrease(report);
  const biggest = report.categories[0];
  if (!biggest) return null;

  return (
    <p className="flex gap-3 rounded-xl bg-primary/10 px-3.5 py-2.5 text-xs leading-relaxed">
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
      {grown
        ? t("insightUp", { amount: formatAmount(grown.total - grown.previous), category: nameOf(grown) })
        : t("insightBiggest", { category: nameOf(biggest) })}
    </p>
  );
}

interface FilterDialogProps {
  open: boolean;
  accounts: Account[];
  filters: Filters;
  onApply: (filters: Filters) => void;
  onClose: () => void;
}

function FilterDialog({ open, accounts, filters, onApply, onClose }: FilterDialogProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(filters);

  function apply() {
    let { start, end } = draft;
    // One date alone means that single day.
    start ||= end;
    end ||= start;
    onApply({ ...draft, start: start < end ? start : end, end: start < end ? end : start });
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("filter")}</DialogTitle>
          <DialogDescription>{t("filterAnalytics")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <FieldShell label={t("account")} htmlFor="filterAccount">
            <NativeSelect
              id="filterAccount"
              value={draft.accountId}
              onChange={(event) => setDraft({ ...draft, accountId: event.target.value })}
            >
              <option value="">{t("allAccounts")}</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </NativeSelect>
          </FieldShell>
          <DateFields start={draft.start} end={draft.end} onChange={(dates) => setDraft({ ...draft, ...dates })} />
          <Button type="submit" size="lg">
            {t("apply")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
