import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

interface PageShellProps {
  title: string;
  description?: string;
  onBack?: () => void;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function PageShell({ title, description, onBack, action, children, className }: PageShellProps) {
  const { t } = useTranslation();

  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4", className)}>
      <div>
        <div className="flex min-h-10 items-center gap-2">
          {onBack ? (
            <button
              type="button"
              aria-label={t("back")}
              onClick={onBack}
              className="-ml-2 flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-primary/10"
            >
              <ArrowLeft className="size-5" />
            </button>
          ) : null}
          <h1 className="min-w-0 flex-1 text-xl font-semibold leading-tight">{title}</h1>
          {action}
        </div>
        {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}
