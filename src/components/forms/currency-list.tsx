import { useTranslation } from "react-i18next";
import { RowList } from "@/components/data-display/row-list";
import { SUPPORTED_CURRENCIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function CurrencyList({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const { t } = useTranslation();

  return (
    <RowList>
      <div role="radiogroup" aria-label={t("currency")} className="divide-y divide-border/70">
        {SUPPORTED_CURRENCIES.map((currency) => (
          <label key={currency.code} className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-sm">
            <input
              type="radio"
              name="currency"
              className="peer sr-only"
              checked={value === currency.code}
              onChange={() => onChange(currency.code)}
            />
            <span
              className={cn(
                "flex size-5 shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                value === currency.code ? "border-primary" : "border-muted-foreground/60"
              )}
            >
              {value === currency.code ? <span className="size-2.5 rounded-full bg-primary" /> : null}
            </span>
            <span className="flex-1">{t(`currency${currency.code}`)}</span>
            <span className="text-muted-foreground">{currency.symbol}</span>
          </label>
        ))}
      </div>
    </RowList>
  );
}
