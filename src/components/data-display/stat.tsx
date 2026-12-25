import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A small number with its label, two per line. */
export function Stat({ label, value, valueClassName }: { label: string; value: ReactNode; valueClassName?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 break-words text-base font-semibold tabular-nums", valueClassName)}>{value}</p>
    </div>
  );
}
