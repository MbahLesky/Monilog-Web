import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/routes/route-constants";

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold">{t("pageNotFound")}</h1>
      <Button asChild>
        <Link to={ROUTES.root}>{t("navHome")}</Link>
      </Button>
    </main>
  );
}
