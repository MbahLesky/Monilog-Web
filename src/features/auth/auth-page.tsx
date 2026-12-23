import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { APP_NAME } from "@/lib/constants";
import monilogLogo from "@/assets/logo/monilog-icon.png";
import { GoogleOneTap } from "@/features/auth/google-one-tap";

interface AuthPageProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  children: ReactNode;
}

/** One centred column with a back arrow, shared by log-in, create-account and reset. */
export function AuthPage({ title, subtitle, backTo, children }: AuthPageProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 py-5 sm:justify-center">
      <GoogleOneTap />
      <div className="-ml-2 min-h-10">
        {backTo ? (
          <button
            type="button"
            aria-label={t("back")}
            onClick={() => navigate(backTo)}
            className="flex size-10 items-center justify-center rounded-full hover:bg-primary/10"
          >
            <ArrowLeft className="size-5" />
          </button>
        ) : null}
      </div>
      <img src={monilogLogo} alt={APP_NAME} className="mt-4 size-14 object-contain" />
      <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
      {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      <div className="mt-6 grid gap-4">{children}</div>
    </main>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger"
          : "rounded-xl bg-primary/10 px-4 py-3 text-sm text-primary"
      }
    >
      {children}
    </p>
  );
}
