import { useMemo, useState, type ReactNode } from "react";
import { FileSpreadsheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Row, RowList, SectionTitle } from "@/components/data-display/row-list";
import { DateFields } from "@/components/forms/date-fields";
import { FieldShell } from "@/components/forms/field-shell";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { historyRepository } from "@/db/repositories/history-repository";
import { buildLedgerReport } from "@/features/reports/ledger-report";
import { settingsPath } from "@/features/settings/settings-sections";
import { useSettings } from "@/hooks/use-settings";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { DEFAULT_CURRENCY } from "@/lib/constants";
import { useLiveQuery } from "@/lib/live-query";
import { cn } from "@/lib/utils";
import { csvExportService } from "@/services/csv-export-service";
import { reportExportService } from "@/services/report-export-service";
import { trackEvent } from "@/services/telemetry-service";
import { useAuthStore } from "@/store/auth-store";
import { toDateInputValue } from "@/utils/date-utils";
import { formatCurrency } from "@/utils/formatting";

type Period = "month" | "lastMonth" | "year" | "all" | "custom";

function periodDates(period: Period, dates: { start: string; end: string }, today: Date) {
  const year = today.getFullYear();
  const month = today.getMonth();
  switch (period) {
    case "month":
      return { start: toDateInputValue(new Date(year, month, 1)), end: null };
    case "lastMonth":
      return { start: toDateInputValue(new Date(year, month - 1, 1)), end: toDateInputValue(new Date(year, month, 0)) };
    case "year":
      return { start: `${year}-01-01`, end: null };
    case "all":
      return { start: null, end: null };
    case "custom":
      return { start: dates.start || null, end: dates.end || null };
  }
}

export function ExportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const profile = useAuthStore((state) => state.profile);
  const data = useLiveQuery(async () => {
    const [items, accounts] = await Promise.all([historyRepository.listAll(), accountsRepository.listActive()]);
    return { items, accounts };
  }, [settings?.userId]);
  /** Empty for all of them. */
  const [accountIds, setAccountIds] = useState<string[]>([]);
  const [period, setPeriod] = useState<Period>("month");
  const [dates, setDates] = useState({ start: "", end: "" });
  const [isExporting, setIsExporting] = useState(false);

  const report = useMemo(
    () =>
      data
        ? buildLedgerReport({
            items: data.items,
            accountIds: accountIds.length > 0 ? accountIds : null,
            ...periodDates(period, dates, new Date()),
            today: toDateInputValue()
          })
        : null,
    [data, accountIds, period, dates]
  );
  const currencyCode = settings?.currencyCode ?? DEFAULT_CURRENCY;

  function toggleAccount(id: string) {
    setAccountIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function download(format: "pdf" | "csv", dataset: string, run: () => Promise<unknown>) {
    setIsExporting(true);
    try {
      await run();
      toast.success(t("downloaded"));
      trackEvent(ANALYTICS_EVENTS.dataExported, { format, dataset });
    } catch {
      toast.error(t("exportFailed"));
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <PageShell title={t("exportPdfCsv")} onBack={() => navigate(settingsPath("data"))} className="lg:mx-auto lg:w-full lg:max-w-3xl">
      <form
        className="grid gap-4 rounded-xl border border-border/70 bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!data || !report) return;
          void download("pdf", "income_expense_report", () =>
            reportExportService.exportPdf({
              report,
              name: settings?.displayName || profile?.name || "",
              accountNames:
                accountIds.length > 0
                  ? data.accounts.filter((account) => accountIds.includes(account.id)).map((account) => account.name)
                  : null,
              currencyCode,
              createdOn: new Date()
            })
          );
        }}
      >
        <h2 className="text-sm font-medium tracking-normal">{t("reportPdf")}</h2>
        <FieldShell label={t("dates")} htmlFor="exportPeriod">
          <NativeSelect
            id="exportPeriod"
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
          >
            <option value="month">{t("thisMonth")}</option>
            <option value="lastMonth">{t("lastMonth")}</option>
            <option value="year">{t("thisYear")}</option>
            <option value="all">{t("dateAllTime")}</option>
            <option value="custom">{t("chooseDates")}</option>
          </NativeSelect>
        </FieldShell>
        {period === "custom" ? (
          <DateFields {...dates} onChange={(next) => setDates((current) => ({ ...current, ...next }))} />
        ) : null}
        {data && data.accounts.length > 1 ? (
          <div role="group" aria-labelledby="exportAccounts" className="grid gap-2">
            <p id="exportAccounts" className="text-sm font-medium">
              {t("accounts")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Choice isOn={accountIds.length === 0} onClick={() => setAccountIds([])}>
                {t("allAccounts")}
              </Choice>
              {data.accounts.map((account) => (
                <Choice
                  key={account.id}
                  isOn={accountIds.includes(account.id)}
                  onClick={() => toggleAccount(account.id)}
                >
                  {account.name}
                </Choice>
              ))}
            </div>
          </div>
        ) : null}
        {report ? (
          report.entries.length > 0 ? (
            <dl className="grid grid-cols-2 gap-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              <div className="min-w-0">
                <dt>{t("income")}</dt>
                <dd className="break-words text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(report.income, currencyCode)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt>{t("expenses")}</dt>
                <dd className="break-words text-sm font-semibold tabular-nums text-foreground">
                  {formatCurrency(report.expenses, currencyCode)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="border-t border-border/70 pt-3 text-sm text-muted-foreground">{t("reportEmpty")}</p>
          )
        ) : null}
        <Button type="submit" size="lg" isLoading={isExporting} disabled={!report || report.entries.length === 0}>
          {t("downloadPdf")}
        </Button>
      </form>

      <section>
        <SectionTitle>{t("csvSpreadsheet")}</SectionTitle>
        <RowList>
          <Row
            icon={FileSpreadsheet}
            title={t("incomeAndExpenses")}
            onClick={() => void download("csv", "transactions", () => csvExportService.exportTransactions())}
            opens
          />
          <Row
            icon={FileSpreadsheet}
            title={t("transfers")}
            onClick={() => void download("csv", "transfers", () => csvExportService.exportTransfers())}
            opens
          />
        </RowList>
      </section>
    </PageShell>
  );
}

function Choice({ isOn, onClick, children }: { isOn: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      onClick={onClick}
      className={cn(
        "min-h-10 max-w-full truncate rounded-xl border px-3 text-sm transition-colors",
        isOn ? "border-primary bg-primary/10 font-medium text-primary" : "border-border hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}
