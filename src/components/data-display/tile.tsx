import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { RowIcon } from "@/components/data-display/row-list";
import { cn } from "@/lib/utils";

/** Tiles side by side. An odd one out fills its line on a phone. */
export function TileGrid({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 max-sm:[&>*:last-child:nth-child(odd)]:col-span-2", className)}>
      {children}
    </div>
  );
}

interface TileProps {
  icon: LucideIcon;
  title: string;
  value: ReactNode;
  valueClassName?: string;
  detail?: string;
  onClick: () => void;
  children?: ReactNode;
}

export function Tile({ icon, title, value, valueClassName, detail, onClick, children }: TileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-w-0 flex-col rounded-xl border border-border/70 bg-card p-3 text-left transition-colors hover:border-primary/50"
    >
      <span className="flex w-full min-w-0 items-center gap-2.5 max-[359px]:gap-2 max-[359px]:[&>span:first-child]:size-7">
        <RowIcon icon={icon} />
        <span className="line-clamp-2 min-w-0 flex-1 break-words text-sm leading-snug max-[359px]:text-[13px]">{title}</span>
      </span>
      <span className={cn("mt-auto max-w-full pt-2 break-words text-base font-semibold tabular-nums", valueClassName)}>{value}</span>
      {detail ? <span className="mt-0.5 block w-full truncate text-xs text-muted-foreground">{detail}</span> : null}
      {children}
    </button>
  );
}
