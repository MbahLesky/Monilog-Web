import { forwardRef, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** The browser's own list, which phones show full size. */
export const NativeSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function NativeSelect({ className, children, ...props }, ref) {
    return (
      <div className={cn("relative min-w-0", className)}>
        <select
          ref={ref}
          {...props}
          className="h-11 w-full appearance-none truncate rounded-lg border border-border/80 bg-card pl-3.5 pr-10 text-sm text-foreground hover:border-primary/25 disabled:opacity-50"
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
    );
  }
);
