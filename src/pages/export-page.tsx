import { useState } from "react";
import { subDays } from "date-fns";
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
import { settingsPath } from "@/features/settings/settings-sections";
import { useSettings } from "@/hooks/use-settings";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { useLiveQuery } from "@/lib/live-query";
import { csvExportService } from "@/services/csv-export-service";
import { pdfStatementService } from "@/services/pdf-statement-service";
import { trackEvent } from "@/services/telemetry-service";
import { useAuthStore } from "@/store/auth-store";
import { toDateInputValue } from "@/utils/date-utils";

type Period = "all" | "30d" | "year" | "custom";

export function ExportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const profile = useAuthStore((state) => state.profile);
  const accounts = useLiveQuery(() => accountsRepository.listActive(), [settings?.userId]);
  const [accountId, setAccountId] = useState("all");
  const [period, setPeriod] = useState<Period>("all");
  const [dates, setDates] = useState({ start: "", end: "" });
  const [isExporting, setIsExporting] = useState(false);

  function periodDates() {
    const today = new Date();
    switch (period) {
      case "all":
        return { startDate: null, endDate: null };
      case "30d":
        return { startDate: toDateInputValue(subDays(today, 29)), endDate: toDateInputValue(today) };
      case "year":
        return { startDate: `${today.getFullYear()}-01-01`, endDate: toDateInputValue(today) };
      case "custom":
        return { startDate: dates.start || null, endDate: dates.end || null };
    }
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
          void download("pdf", "financial_statement", () =>
            pdfStatementService.exportBankStatement({
              holderName: settings?.displayName || profile?.name || profile?.email || undefined,
              accountIdFilter: accountId,
              ...periodDates()
            })
          );
        }}
      >
        <h2 className="text-sm font-medium tracking-normal">{t("pdfStatement")}</h2>
        <FieldShell label={t("account")} htmlFor="exportAccount">
          <NativeSelect id="exportAccount" value={accountId} onChange={(event) => setAccountId(event.target.value)}>
            <option value="all">{t("allAccounts")}</option>
            {(accounts ?? []).map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </NativeSelect>
        </FieldShell>
        <FieldShell label={t("dates")} htmlFor="exportPeriod">
          <NativeSelect
            id="exportPeriod"
            value={period}
            onChange={(event) => setPeriod(event.target.value as Period)}
          >
            <option value="all">{t("dateAllTime")}</option>
            <option value="30d">{t("dateLast30Days")}</option>
            <option value="year">{t("thisYear")}</option>
            <option value="custom">{t("chooseDates")}</option>
          </NativeSelect>
        </FieldShell>
        {period === "custom" ? (
          <DateFields {...dates} onChange={(next) => setDates((current) => ({ ...current, ...next }))} />
        ) : null}
        <Button type="submit" size="lg" isLoading={isExporting}>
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
