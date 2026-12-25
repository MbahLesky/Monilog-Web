import type { SpendingBar } from "@/features/analytics/spending-report";
import { cn } from "@/lib/utils";
import { formatAmount } from "@/utils/formatting";

const MAX_VALUE_LABELS = 7;

interface BarChartProps {
  title: string;
  bars: SpendingBar[];
  labelOf: (bar: SpendingBar) => string;
}

export function BarChart({ title, bars, labelOf }: BarChartProps) {
  const highest = Math.max(...bars.map((bar) => bar.total), 1);
  const showValues = bars.length <= MAX_VALUE_LABELS;

  return (
    <div
      role="img"
      aria-label={`${title}: ${bars.map((bar) => `${labelOf(bar)} ${formatAmount(bar.total)}`).join(", ")}`}
      className="flex h-28 items-stretch gap-1.5 lg:h-72 lg:gap-3"
    >
      {bars.map((bar) => (
        <div
          key={bar.start.getTime()}
          title={`${labelOf(bar)}: ${formatAmount(bar.total)}`}
          className="flex min-w-0 flex-1 flex-col justify-end text-center"
        >
          {showValues && bar.total > 0 ? (
            <span className="mb-1 text-[10px] font-medium leading-tight tabular-nums">{compactAmount(bar.total, bars.length)}</span>
          ) : null}
          <div
            className={cn("w-full rounded-md", bar.total > 0 ? "bg-primary" : "bg-foreground/10")}
            style={{ height: bar.total > 0 ? `${Math.max(3, (bar.total / highest) * 68)}%` : 3 }}
          />
          <span className="mt-1.5 truncate text-[11px] text-muted-foreground">{labelOf(bar)}</span>
        </div>
      ))}
    </div>
  );
}

/** Seven full amounts don't fit side by side on a phone. */
function compactAmount(value: number, count: number) {
  if (count <= 5 || value < 10_000) return formatAmount(value);
  return value < 1_000_000 ? `${formatAmount(Math.round(value / 1000))}k` : `${formatAmount(Math.round(value / 100_000) / 10)}M`;
}
