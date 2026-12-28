import { parseISO } from "date-fns";
import i18n from "@/i18n";
import { TRANSFER_FEE } from "@/features/analytics/spending-report";
import type { LedgerReport, ReportCategory, ReportEntry } from "@/features/reports/ledger-report";
import { PAGE_HEIGHT, PAGE_WIDTH, PdfDocument, textWidth, toPdfText, wrapText, type Rgb } from "@/features/reports/pdf-document";
import { formatAmount, formatCurrency, formatDate } from "@/utils/formatting";

const INK: Rgb = [15, 23, 42];
const MUTED: Rgb = [100, 116, 139];
const LINE: Rgb = [226, 232, 240];
const SOFT: Rgb = [243, 247, 250];
const TEAL: Rgb = [8, 134, 127];
const RED: Rgb = [192, 65, 45];

const MARGIN = 40;
const RIGHT = PAGE_WIDTH - MARGIN;
const BOTTOM = PAGE_HEIGHT - 56;

const CELL = { size: 8.5 };
const LINE_HEIGHT = 11;
/** Left edges of the columns; amounts end at the right edges below. */
const COLUMNS = { date: MARGIN, details: 104, category: 252, account: 340 };
const INCOME_RIGHT = 484;

export interface ReportPdfInput {
  report: LedgerReport;
  /** Empty when unknown. */
  name: string;
  /** Chosen account names; null for all of them. */
  accountNames: string[] | null;
  currencyCode: string;
  createdOn: Date;
}

/** Keep the layout the same as the mobile app's report_pdf.dart. */
export function buildReportPdf(input: ReportPdfInput): Uint8Array<ArrayBuffer> {
  const { report } = input;
  const t = i18n.t.bind(i18n);
  const doc = new PdfDocument(`Moniilog - ${t("reportTitle")}`);
  let y = drawHeader(doc, input);

  function makeRoom(height: number) {
    if (y + height <= BOTTOM) return false;
    doc.addPage();
    y = MARGIN;
    return true;
  }

  function heading(text: string) {
    doc.text(text, MARGIN, y + 12, { size: 12, bold: true, color: INK });
    y += 24;
  }

  function categories(title: string, list: ReportCategory[], color: Rgb) {
    if (list.length === 0) return;
    makeRoom(24 + 22);
    heading(title);
    for (const category of list) {
      makeRoom(22);
      const [name] = wrapText(categoryName(category.name), 150, 1, { size: 9.5 });
      doc.text(name ?? "", MARGIN, y + 10, { size: 9.5, color: INK });
      doc.rect(200, y + 3, 200, 7, SOFT);
      doc.rect(200, y + 3, Math.max(1.5, 200 * category.share), 7, color);
      doc.text(formatShare(category.share), 445, y + 10, { size: 9.5, color: MUTED, align: "right" });
      doc.text(formatAmount(category.total), RIGHT, y + 10, { size: 9.5, bold: true, color: INK, align: "right" });
      y += 20;
    }
    y += 14;
  }

  function tableHeader() {
    const style = { size: 8, bold: true, color: MUTED };
    doc.rect(MARGIN, y, RIGHT - MARGIN, 18, SOFT);
    doc.text(t("date"), COLUMNS.date + 4, y + 12, style);
    doc.text(t("description"), COLUMNS.details, y + 12, style);
    doc.text(t("category"), COLUMNS.category, y + 12, style);
    doc.text(t("account"), COLUMNS.account, y + 12, style);
    doc.text(t("income"), INCOME_RIGHT, y + 12, { ...style, align: "right" });
    doc.text(t("expense"), RIGHT - 4, y + 12, { ...style, align: "right" });
    y += 18;
  }

  categories(t("reportExpensesByCategory"), report.expenseCategories, RED);
  categories(t("reportIncomeByCategory"), report.incomeCategories, TEAL);

  makeRoom(24 + 18 + 40);
  heading(t("reportRecords", { count: report.entries.length }));
  tableHeader();
  for (const entry of report.entries) {
    const details = wrapText(describe(entry), COLUMNS.category - COLUMNS.details - 10, 3, CELL);
    const category = wrapText(entryCategory(entry), COLUMNS.account - COLUMNS.category - 8, 2, CELL);
    const account = wrapText(entry.accountName, 78, 2, CELL);
    const height = Math.max(details.length, category.length, account.length) * LINE_HEIGHT + 7;
    if (makeRoom(height)) tableHeader();

    const column = (lines: string[], x: number, color: Rgb) =>
      lines.forEach((line, index) => doc.text(line, x, y + 12 + index * LINE_HEIGHT, { ...CELL, color }));
    column([formatReportDay(entry.item.day)], COLUMNS.date + 4, MUTED);
    column(details, COLUMNS.details, INK);
    column(category, COLUMNS.category, MUTED);
    column(account, COLUMNS.account, MUTED);
    amountCell(doc, entry.income, INCOME_RIGHT, y + 12, TEAL);
    amountCell(doc, entry.expense, RIGHT - 4, y + 12, INK);
    y += height;
    doc.rect(MARGIN, y - 0.5, RIGHT - MARGIN, 0.5, LINE);
  }

  if (makeRoom(22)) tableHeader();
  doc.text(t("reportTotal"), COLUMNS.date + 4, y + 14, { ...CELL, bold: true, color: INK });
  amountCell(doc, report.income, INCOME_RIGHT, y + 14, TEAL, true);
  amountCell(doc, report.expenses, RIGHT - 4, y + 14, INK, true);
  y += 30;

  const note = wrapText(t("reportTransfersNote"), RIGHT - MARGIN, 3, { size: 8.5 });
  makeRoom(note.length * LINE_HEIGHT);
  note.forEach((line, index) => doc.text(line, MARGIN, y + 8 + index * LINE_HEIGHT, { size: 8.5, color: MUTED }));

  drawFooters(doc, input.createdOn);
  return doc.toBytes();
}

function drawHeader(doc: PdfDocument, { report, name, accountNames, currencyCode }: ReportPdfInput) {
  const t = i18n.t.bind(i18n);
  doc.rect(0, 0, PAGE_WIDTH, 6, TEAL);
  doc.text("Moniilog", MARGIN, 44, { size: 12, bold: true, color: TEAL });
  if (toPdfText(name)) doc.text(name, RIGHT, 44, { size: 10, color: MUTED, align: "right" });
  doc.text(t("reportTitle"), MARGIN, 72, { size: 20, bold: true, color: INK });
  doc.text(`${formatReportDay(report.start)} – ${formatReportDay(report.end)}`, MARGIN, 91, { size: 11, color: INK });

  const accounts = wrapText(accountNames?.join(", ") ?? t("allAccounts"), RIGHT - MARGIN, 2, { size: 10 });
  accounts.forEach((line, index) => doc.text(line, MARGIN, 107 + index * 13, { size: 10, color: MUTED }));

  const top = 107 + accounts.length * 13 + 4;
  const gap = 10;
  const width = (RIGHT - MARGIN - gap * 2) / 3;
  const totals = [
    { label: t("income"), value: report.income, color: TEAL },
    { label: t("expenses"), value: report.expenses, color: RED },
    { label: t("reportDifference"), value: report.income - report.expenses, color: INK }
  ];
  totals.forEach(({ label, value, color }, index) => {
    const x = MARGIN + index * (width + gap);
    const amount = formatCurrency(value, currencyCode);
    doc.rect(x, top, width, 56, SOFT);
    doc.rect(x, top, 3, 56, color);
    doc.text(label, x + 14, top + 20, { size: 9, color: MUTED });
    doc.text(amount, x + 14, top + 41, { size: fitSize(amount, width - 22, 15), bold: true, color });
  });
  return top + 56 + 24;
}

function drawFooters(doc: PdfDocument, createdOn: Date) {
  const t = i18n.t.bind(i18n);
  const style = { size: 8, color: MUTED };
  const created = t("reportCreated", {
    date: formatDate(createdOn, { day: "numeric", month: "long", year: "numeric" })
  });
  for (let page = 0; page < doc.pageCount; page++) {
    doc.text(created, MARGIN, PAGE_HEIGHT - 30, style, page);
    const label = t("reportPage", { page: page + 1, total: doc.pageCount });
    doc.text(label, RIGHT, PAGE_HEIGHT - 30, { ...style, align: "right" }, page);
  }
}

function amountCell(doc: PdfDocument, value: number, right: number, y: number, color: Rgb, isTotal = false) {
  if (value === 0 && !isTotal) return;
  const text = formatAmount(value);
  doc.text(text, right, y, { size: fitSize(text, 62, CELL.size), bold: true, color, align: "right" });
}

/** Very large amounts are written smaller instead of being cut. */
function fitSize(text: string, width: number, size: number) {
  return Math.min(size, Math.floor(((size * width) / textWidth(text, { size, bold: true })) * 10) / 10);
}

export function formatReportDay(day: string) {
  return day ? formatDate(parseISO(day), { day: "2-digit", month: "short", year: "numeric" }) : "";
}

function formatShare(share: number) {
  const percent = Math.round(share * 100);
  return percent === 0 ? "< 1%" : `${percent}%`;
}

function categoryName(name: string) {
  return name === TRANSFER_FEE ? i18n.t("transferFee") : name || i18n.t("noCategory");
}

function entryCategory({ item }: ReportEntry) {
  return categoryName(item.type === "transfer" ? TRANSFER_FEE : (item.categoryName ?? ""));
}

/** What was written down, or else what it was for. */
function describe(entry: ReportEntry) {
  const { item } = entry;
  if (toPdfText(item.description)) return item.description;
  return item.type === "transfer"
    ? i18n.t("reportTransferBetween", { from: item.accountName, to: item.toAccountName ?? "" })
    : entryCategory(entry);
}
