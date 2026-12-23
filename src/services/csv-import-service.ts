import Papa from "papaparse";
import i18n from "@/i18n";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { auditRepository } from "@/db/repositories/audit-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import type {
  ImportMappingChoice,
  ImportRecord,
  InvalidImportRow,
  ParsedImportRow,
  TransactionType
} from "@/types";
import { createId } from "@/utils/id";
import { nowIso, toLedgerDay } from "@/utils/date-utils";

const REQUIRED_HEADERS = ["date", "type", "amount", "account"] as const;

function normalizeHeader(value: string) {
  return value.trim().toLowerCase();
}

function createInvalidRow(
  rowNumber: number,
  reason: string,
  raw: Record<string, string>
): InvalidImportRow {
  return {
    rowNumber,
    reason,
    raw
  };
}

function duplicateKey(entry: {
  transactionDate: string;
  type: TransactionType;
  amount: number;
  accountId: string;
  description: string;
}) {
  return [
    toLedgerDay(entry.transactionDate),
    entry.type,
    entry.amount.toFixed(2),
    entry.accountId,
    entry.description.trim().toLowerCase()
  ].join("|");
}

function isValidIsoDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export interface ImportPreview {
  headers: string[];
  validRows: ParsedImportRow[];
  invalidRows: InvalidImportRow[];
  accountMappings: ImportMappingChoice[];
  categoryMappings: ImportMappingChoice[];
}

export const csvImportService = {
  async parseFile(file: File): Promise<ImportPreview> {
    const [accounts, categories] = await Promise.all([
      accountsRepository.listActive(),
      categoriesRepository.listActive()
    ]);
    const text = await file.text();
    // Papa finds the separator itself: French spreadsheets save with semicolons.
    const parseResult = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: false,
      transformHeader: normalizeHeader
    });

    const headers = (parseResult.meta.fields ?? []).filter(Boolean);
    if (headers.length === 0) {
      throw new Error(i18n.t("importEmptyFile"));
    }

    const missingHeaders = REQUIRED_HEADERS.filter((header) => !headers.includes(header));
    if (missingHeaders.length > 0) {
      throw new Error(i18n.t("importMissingColumns", { columns: missingHeaders.join(", ") }));
    }

    const validRows: ParsedImportRow[] = [];
    const invalidRows: InvalidImportRow[] = [];
    const seenRows = new Set<string>();

    parseResult.data.forEach((row, index) => {
      const rowNumber = index + 2;
      const normalizedRow = Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, typeof value === "string" ? value.trim() : ""])
      );

      const isEmpty = Object.values(normalizedRow).every((value) => value.length === 0);
      if (isEmpty) {
        return;
      }

      const date = normalizedRow.date ?? "";
      const type = normalizedRow.type?.toLowerCase() ?? "";
      const amount = Number(normalizedRow.amount ?? "");
      const account = normalizedRow.account ?? "";
      const category = normalizedRow.category ?? "";
      const note = normalizedRow.note ?? "";

      if (!isValidIsoDate(date)) {
        invalidRows.push(createInvalidRow(rowNumber, "importBadDate", normalizedRow));
        return;
      }

      if (type !== "income" && type !== "expense") {
        invalidRows.push(
          createInvalidRow(rowNumber, "importBadType", normalizedRow)
        );
        return;
      }

      if (!Number.isFinite(amount) || amount <= 0) {
        invalidRows.push(
          createInvalidRow(rowNumber, "importBadAmount", normalizedRow)
        );
        return;
      }

      if (account.length === 0) {
        invalidRows.push(createInvalidRow(rowNumber, "importNoAccount", normalizedRow));
        return;
      }

      const rowKey = [date, type, amount.toFixed(2), account.toLowerCase(), note.toLowerCase()].join("|");
      if (seenRows.has(rowKey)) {
        invalidRows.push(
          createInvalidRow(rowNumber, "importRepeatedRow", normalizedRow)
        );
        return;
      }

      seenRows.add(rowKey);

      validRows.push({
        date,
        type: type as TransactionType,
        amount,
        account,
        category,
        note,
        rowNumber
      });
    });

    const accountMappings = Array.from(new Set(validRows.map((row) => row.account.trim()))).map((sourceName) => {
      const existing = accounts.find(
        (account) => account.name.trim().toLowerCase() === sourceName.trim().toLowerCase()
      );

      return {
        sourceName,
        targetId: existing?.id,
        createNew: !existing
      } satisfies ImportMappingChoice;
    });

    const categoryMappings = Array.from(
      new Map(
        validRows.map((row) => [
          `${row.type}:${row.category.trim().toLowerCase()}`,
          {
            sourceName: row.category.trim(),
            targetType: row.type
          }
        ])
      ).values()
    ).map((mapping) => {
      const existing = categories.find(
        (category) =>
          category.type === mapping.targetType &&
          category.name.trim().toLowerCase() === mapping.sourceName.trim().toLowerCase()
      );

      return {
        sourceName: mapping.sourceName,
        targetId: existing?.id,
        // Rows without a category are saved without one.
        createNew: !existing && mapping.sourceName.length > 0,
        targetType: mapping.targetType
      } satisfies ImportMappingChoice;
    });

    return {
      headers,
      validRows,
      invalidRows,
      accountMappings,
      categoryMappings
    };
  },

  async commitImport(input: {
    fileName: string;
    preview: ImportPreview;
    accountMappings: ImportMappingChoice[];
    categoryMappings: ImportMappingChoice[];
  }) {
    const createdAccounts = new Map<string, string>();
    const createdCategories = new Map<string, string>();
    let successfulRows = 0;
    let skippedRows = 0;

    for (const mapping of input.accountMappings) {
      if (!mapping.createNew || mapping.targetId) {
        continue;
      }

      const account = await accountsRepository.createAccount({
        name: mapping.sourceName,
        type: "other",
        openingBalance: 0
      });

      createdAccounts.set(mapping.sourceName.toLowerCase(), account.id);
    }

    for (const mapping of input.categoryMappings) {
      if (!mapping.createNew || mapping.targetId || !mapping.targetType) {
        continue;
      }

      const category = await categoriesRepository.createCategory({
        name: mapping.sourceName,
        type: mapping.targetType
      });

      createdCategories.set(`${mapping.targetType}:${mapping.sourceName.toLowerCase()}`, category.id);
    }

    const known = new Set((await transactionsRepository.listActive()).map(duplicateKey));

    for (const row of input.preview.validRows) {
      const accountMapping = input.accountMappings.find(
        (mapping) => mapping.sourceName.toLowerCase() === row.account.trim().toLowerCase()
      );
      const categoryMapping = input.categoryMappings.find(
        (mapping) =>
          mapping.targetType === row.type &&
          mapping.sourceName.trim().toLowerCase() === row.category.trim().toLowerCase()
      );

      const accountId =
        accountMapping?.targetId ?? createdAccounts.get(row.account.trim().toLowerCase());
      const categoryId =
        categoryMapping?.targetId ??
        createdCategories.get(`${row.type}:${row.category.trim().toLowerCase()}`) ??
        null;

      if (!accountId) {
        skippedRows += 1;
        continue;
      }

      if (known.has(duplicateKey({ ...row, accountId, transactionDate: row.date, description: row.note }))) {
        skippedRows += 1;
        continue;
      }

      await transactionsRepository.createTransaction({
        amount: row.amount,
        type: row.type,
        accountId,
        categoryId,
        description: row.note,
        transactionDate: row.date
      });

      successfulRows += 1;
    }

    const failedRows = input.preview.invalidRows.length + skippedRows;
    const record: ImportRecord = {
      id: createId("import"),
      fileName: input.fileName,
      format: "csv",
      totalRecords: input.preview.validRows.length + input.preview.invalidRows.length,
      successfulRecords: successfulRows,
      failedRecords: failedRows,
      status:
        successfulRows === 0 ? "failed" : failedRows > 0 ? "partial" : "success",
      errorSummary: failedRows > 0 ? i18n.t("importSkippedRows", { count: failedRows }) : "",
      createdAt: nowIso()
    };

    await auditRepository.addImportRecord(record);
    return record;
  }
};

