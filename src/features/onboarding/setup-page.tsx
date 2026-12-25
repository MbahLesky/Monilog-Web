import type { FormEvent, ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";

const SETUP_STEPS = ["name", "currency", "balances", "reminder"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

interface SetupPageProps {
  step: SetupStep;
  title: string;
  subtitle: string;
  onBack?: () => void;
  onSubmit: () => void | Promise<void>;
  footer: ReactNode;
  children: ReactNode;
}

/** One setup question with its progress. Guests aren't asked for a name. */
export function SetupPage({ step, title, subtitle, onBack, onSubmit, footer, children }: SetupPageProps) {
  const { t } = useTranslation();
  const isGuest = useAuthStore((state) => state.isGuest);
  const steps = isGuest ? SETUP_STEPS.filter((item) => item !== "name") : SETUP_STEPS;
  const position = steps.findIndex((item) => item === step) + 1;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void onSubmit();
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-8 pt-5 sm:justify-center"
    >
      <div className="flex min-h-10 items-center gap-3">
        {onBack ? (
          <button
            type="button"
            aria-label={t("back")}
            onClick={onBack}
            className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-primary/10"
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : null}
        <div className="flex flex-1 gap-1.5" aria-hidden="true">
          {steps.map((item, index) => (
            <span
              key={item}
              className={cn("h-1 flex-1 rounded-full", index < position ? "bg-primary" : "bg-foreground/15")}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {t("setupStep", { step: position, total: steps.length })}
        </span>
      </div>

      <h1 className="mt-6 text-2xl font-semibold leading-tight">{title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
      <div className="mt-6 grid flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 sm:flex-none">{children}</div>
      <div className="mt-8 grid gap-2">{footer}</div>
    </form>
  );
}
