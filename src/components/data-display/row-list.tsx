import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** A card of thin rows with a line between them. */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("divide-y divide-border/70 rounded-xl border border-border/70 bg-card px-3.5", className)}>
      {children}
    </div>
  );
}

export function RowIcon({ icon: Icon, isDanger }: { icon: LucideIcon; isDanger?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg",
        isDanger ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

interface RowProps {
  icon?: LucideIcon;
  title: ReactNode;
  subtitle?: ReactNode;
  value?: ReactNode;
  valueClassName?: string;
  onClick?: () => void;
  /** Shows an arrow: the row opens something. */
  opens?: boolean;
  /** The row whose page is showing beside the list. */
  isActive?: boolean;
  /** Erases something for good. */
  isDanger?: boolean;
  /** Control at the end of the row, such as a switch. */
  children?: ReactNode;
}

export function Row({
  icon,
  title,
  subtitle,
  value,
  valueClassName,
  onClick,
  opens,
  isActive,
  isDanger,
  children
}: RowProps) {
  const content = (
    <>
      {icon ? <RowIcon icon={icon} isDanger={isDanger} /> : null}
      <span className="min-w-0 flex-1">
        <span className={cn("block break-words text-sm leading-snug", isDanger && "text-danger")}>{title}</span>
        {subtitle ? (
          <span className="block break-words text-xs leading-snug text-muted-foreground">{subtitle}</span>
        ) : null}
      </span>
      {value !== undefined ? (
        <span className={cn("max-w-[55%] shrink-0 text-right text-sm font-semibold tabular-nums", valueClassName)}>
          {value}
        </span>
      ) : null}
      {children}
      {opens ? <ChevronRight className="size-4 shrink-0 text-muted-foreground" /> : null}
    </>
  );

  const className = "flex min-h-12 w-full items-center gap-3 py-2 text-left";
  return onClick ? (
    <button
      type="button"
      aria-current={isActive || undefined}
      onClick={onClick}
      className={cn(className, "transition-colors hover:text-primary", isActive && "font-medium text-primary")}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-1.5 flex min-h-8 items-center justify-between gap-3">
      <h2 className="text-sm font-medium tracking-normal">{children}</h2>
      {action}
    </div>
  );
}
