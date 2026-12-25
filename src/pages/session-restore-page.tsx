import { LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import monilogLogo from "@/assets/logo/monilog-icon.png";

export function SessionRestorePage() {
  const { t } = useTranslation();

  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-5 px-4">
      <img src={monilogLogo} alt="" className="size-16 object-contain" />
      <LoaderCircle className="size-6 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
