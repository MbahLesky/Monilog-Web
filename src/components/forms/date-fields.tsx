import { useTranslation } from "react-i18next";
import { FieldShell } from "@/components/forms/field-shell";
import { Input } from "@/components/ui/input";

/** Two dates side by side, as yyyy-MM-dd. */
export function DateFields({
  start,
  end,
  onChange
}: {
  start: string;
  end: string;
  onChange: (dates: { start?: string; end?: string }) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <FieldShell label={t("dateFrom")} htmlFor="dateFrom">
        <Input id="dateFrom" type="date" value={start} onChange={(event) => onChange({ start: event.target.value })} />
      </FieldShell>
      <FieldShell label={t("dateTo")} htmlFor="dateTo">
        <Input id="dateTo" type="date" value={end} onChange={(event) => onChange({ end: event.target.value })} />
      </FieldShell>
    </div>
  );
}
