import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { PageShell } from "@/components/layout/page-shell";
import { ImportWorkspace } from "@/features/import-export/import-workspace";
import { settingsPath } from "@/features/settings/settings-sections";
import { ROUTES } from "@/routes/route-constants";

export function ImportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <PageShell title={t("importRecords")} onBack={() => navigate(settingsPath("data"))} className="lg:mx-auto lg:w-full lg:max-w-3xl">
      <ImportWorkspace continueLabel={t("navHome")} continueTo={ROUTES.dashboard} />
    </PageShell>
  );
}
