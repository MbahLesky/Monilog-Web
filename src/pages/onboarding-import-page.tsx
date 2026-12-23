import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { PageShell } from "@/components/layout/page-shell";
import { ImportWorkspace } from "@/features/import-export/import-workspace";
import { ROUTES } from "@/routes/route-constants";

export function OnboardingImportPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6">
      <PageShell title={t("importRecords")} onBack={() => navigate(ROUTES.onboardingBalances)}>
        <ImportWorkspace continueLabel={t("continueSetup")} continueTo={ROUTES.onboardingBalances} />
      </PageShell>
    </main>
  );
}
