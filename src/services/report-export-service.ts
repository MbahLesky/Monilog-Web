import { auditRepository } from "@/db/repositories/audit-repository";
import { buildReportPdf, type ReportPdfInput } from "@/features/reports/report-pdf";
import { nowIso } from "@/utils/date-utils";
import { createId } from "@/utils/id";

export const reportExportService = {
  async exportPdf(input: ReportPdfInput) {
    const { report, accountNames } = input;
    const fileName = `moniilog_report_${report.start}_${report.end}.pdf`;
    const url = URL.createObjectURL(new Blob([buildReportPdf(input)], { type: "application/pdf" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    // Phones may still be reading it when click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);

    await auditRepository.addExportRecord({
      id: createId("export"),
      format: "pdf",
      recordCount: report.entries.length,
      filtersApplied: `${accountNames?.join(", ") ?? "all"} | ${report.start} - ${report.end}`,
      fileName,
      createdAt: nowIso()
    });
  }
};
