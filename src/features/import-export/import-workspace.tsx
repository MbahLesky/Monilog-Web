import { useState } from "react";
import { CheckCircle2, FileUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { RowList, SectionTitle } from "@/components/data-display/row-list";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { useLiveQuery } from "@/lib/live-query";
import { csvImportService, type ImportPreview } from "@/services/csv-import-service";
import { trackEvent } from "@/services/telemetry-service";
import type { ImportMappingChoice, ImportRecord } from "@/types";

const CREATE = "__create__";
const NONE = "";
const SHOWN_ISSUES = 10;

interface ImportWorkspaceProps {
  continueLabel: string;
  continueTo: string;
}

export function ImportWorkspace({ continueLabel, continueTo }: ImportWorkspaceProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const accounts = useLiveQuery(() => accountsRepository.listActive(), []);
  const categories = useLiveQuery(() => categoriesRepository.listActive(), []);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [accountMappings, setAccountMappings] = useState<ImportMappingChoice[]>([]);
  const [categoryMappings, setCategoryMappings] = useState<ImportMappingChoice[]>([]);
  const [result, setResult] = useState<ImportRecord | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  async function readFile(file: File | undefined) {
    if (!file) return;
    try {
      const next = await csvImportService.parseFile(file);
      setPreview(next);
      setFileName(file.name);
      setAccountMappings(next.accountMappings);
      setCategoryMappings(next.categoryMappings);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("importFailed"));
    }
  }

  async function confirmImport() {
    if (!preview) return;
    setIsImporting(true);
    try {
      const record = await csvImportService.commitImport({ fileName, preview, accountMappings, categoryMappings });
      setResult(record);
      trackEvent(ANALYTICS_EVENTS.dataImported, {
        format: "csv",
        rows_imported: record.successfulRecords,
        rows_failed: record.failedRecords
      });
    } catch {
      toast.error(t("importFailed"));
    } finally {
      setIsImporting(false);
    }
  }

  if (result) {
    return (
      <>
        <div className="flex gap-3 rounded-xl bg-primary/10 p-4 text-sm">
          <CheckCircle2 className="size-5 shrink-0 text-primary" />
          <div>
            <p className="font-medium">{t("importedRows", { count: result.successfulRecords })}</p>
            {result.errorSummary ? <p className="mt-1 text-muted-foreground">{result.errorSummary}</p> : null}
          </div>
        </div>
        <Button size="lg" onClick={() => navigate(continueTo)}>
          {continueLabel}
        </Button>
      </>
    );
  }

  return (
    <>
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-5 py-8 text-center focus-within:border-primary hover:border-primary/60">
        <FileUp className="size-6 text-primary" />
        <span className="break-all text-sm font-medium">{preview ? fileName : t("chooseCsvFile")}</span>
        <span className="text-xs text-muted-foreground">{preview ? t("chooseAnotherCsv") : t("importColumns")}</span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(event) => {
            void readFile(event.target.files?.[0]);
            // Lets the same file be picked again after fixing it.
            event.target.value = "";
          }}
        />
      </label>

      {preview ? (
        <>
          <MappingList
            title={t("accounts")}
            mappings={accountMappings}
            optionsFor={() => accounts ?? []}
            onChange={setAccountMappings}
          />
          <MappingList
            title={t("categories")}
            mappings={categoryMappings}
            optionsFor={(mapping) => (categories ?? []).filter((category) => category.type === mapping.targetType)}
            onChange={setCategoryMappings}
          />

          {preview.invalidRows.length > 0 ? (
            <section>
              <SectionTitle>{t("importIssues", { count: preview.invalidRows.length })}</SectionTitle>
              <RowList>
                {preview.invalidRows.slice(0, SHOWN_ISSUES).map((row) => (
                  <p key={row.rowNumber} className="py-2 text-sm">
                    <span className="font-medium">{t("rowLabel", { number: row.rowNumber })}:</span> {t(row.reason)}
                  </p>
                ))}
              </RowList>
            </section>
          ) : null}

          <Button
            size="lg"
            isLoading={isImporting}
            disabled={preview.validRows.length === 0}
            onClick={() => void confirmImport()}
          >
            {preview.validRows.length > 0
              ? t("importValidRows", { count: preview.validRows.length })
              : t("noValidRows")}
          </Button>
        </>
      ) : null}
    </>
  );
}

interface MappingListProps {
  title: string;
  mappings: ImportMappingChoice[];
  optionsFor: (mapping: ImportMappingChoice) => Array<{ id: string; name: string }>;
  onChange: (mappings: ImportMappingChoice[]) => void;
}

/** Where each name found in the file goes: something that exists, or a new one. */
function MappingList({ title, mappings, optionsFor, onChange }: MappingListProps) {
  const { t } = useTranslation();
  if (mappings.length === 0) return null;

  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <RowList>
        {mappings.map((mapping, index) => {
          const id = `mapping-${title}-${index}`;
          return (
            <div key={id} className="grid grid-cols-2 items-center gap-3 py-2">
              <label htmlFor={id} className="min-w-0 break-words text-sm">
                {mapping.sourceName || t("noCategory")}
                {mapping.targetType ? (
                  <span className="block text-xs text-muted-foreground">{t(mapping.targetType)}</span>
                ) : null}
              </label>
              <NativeSelect
                id={id}
                value={mapping.createNew ? CREATE : (mapping.targetId ?? NONE)}
                onChange={(event) => {
                  const { value } = event.target;
                  onChange(
                    mappings.map((item, itemIndex) =>
                      itemIndex === index
                        ? { ...item, targetId: value === CREATE ? undefined : value || undefined, createNew: value === CREATE }
                        : item
                    )
                  );
                }}
              >
                {mapping.sourceName ? (
                  <option value={CREATE}>{t("createNew")}</option>
                ) : (
                  <option value={NONE}>{t("noCategory")}</option>
                )}
                {optionsFor(mapping).map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          );
        })}
      </RowList>
    </section>
  );
}
