import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { TypedConfirmDialog } from "@/components/ui/typed-confirm-dialog";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";
import type { AppSettings } from "@/types";

export function ProfileSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const profile = useAuthStore((state) => state.profile);
  const saveName = useAuthStore((state) => state.saveName);
  const signOut = useAuthStore((state) => state.signOut);
  const [name, setName] = useState(settings.displayName || profile?.name || "");
  const [isSaving, setIsSaving] = useState(false);
  const deleteAccount = useAuthStore((state) => state.deleteAccount);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  async function handleSave() {
    if (!name.trim()) return void toast.error(t("nameRequired"));
    setIsSaving(true);
    try {
      await saveName(name);
      toast.success(t("saved"));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      navigate(ROUTES.welcome, { replace: true });
    } catch {
      toast.error(t("authErrorNetwork"));
    }
  }

  async function handleDelete() {
    try {
      await deleteAccount();
      toast.success(t("deleteMyAccountDone"));
      navigate(ROUTES.welcome, { replace: true });
    } catch {
      toast.error(t("eraseFailed"));
    }
  }

  return (
    <>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
      >
        <FieldShell label={t("setupNameLabel")} htmlFor="profileName">
          <Input
            id="profileName"
            autoComplete="given-name"
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </FieldShell>
        <Button type="submit" size="lg" isLoading={isSaving}>
          {t("save")}
        </Button>
      </form>

      {user ? (
        <div className="grid gap-3 border-t border-border/70 pt-4">
          {user.email ? (
            <p className="break-words text-sm text-muted-foreground">{t("signedInAs", { email: user.email })}</p>
          ) : null}
          <Button variant="outline" size="lg" className="text-danger" onClick={() => setIsLeaving(true)}>
            {t("authSignOut")}
          </Button>
          <button
            type="button"
            className="mx-auto rounded-md px-3 py-2 text-sm text-danger hover:underline"
            onClick={() => setIsDeleting(true)}
          >
            {t("deleteMyAccount")}
          </button>
        </div>
      ) : (
        <div className="grid gap-3 border-t border-border/70 pt-4">
          <p className="text-sm text-muted-foreground">{t("guestKeepData")}</p>
          <Button size="lg" onClick={() => navigate(ROUTES.register)}>
            {t("welcomeCreateAccount")}
          </Button>
          <Button variant="outline" size="lg" className="text-primary" onClick={() => navigate(ROUTES.login)}>
            {t("welcomeHaveAccount")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={isLeaving}
        title={t("authSignOutConfirmTitle")}
        body={t("webSignOutBody")}
        confirmLabel={t("authSignOut")}
        onConfirm={() => void handleSignOut()}
        onClose={() => setIsLeaving(false)}
      />
      <TypedConfirmDialog
        open={isDeleting}
        title={t("deleteMyAccountTitle")}
        body={t("deleteMyAccountBody")}
        word={t("deleteWord")}
        confirmLabel={t("deleteMyAccount")}
        onConfirm={handleDelete}
        onClose={() => setIsDeleting(false)}
      />
    </>
  );
}
