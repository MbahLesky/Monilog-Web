import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authErrorMessage } from "@/features/auth/auth-error-message";
import { AuthPage, FormMessage } from "@/features/auth/auth-page";
import { PasswordInput } from "@/features/auth/password-input";
import {
  forgotPasswordSchema,
  newPasswordSchema,
  type ForgotPasswordFormValues,
  type NewPasswordFormValues
} from "@/features/auth/schemas";
import { SessionRestorePage } from "@/pages/session-restore-page";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";

/** Asks for the email, then, when opened from that email, for the new password. */
export function ResetPasswordPage() {
  const status = useAuthStore((state) => state.status);

  if (status === "checking") return <SessionRestorePage />;
  return status === "signed_in" ? <NewPasswordForm /> : <SendLinkForm />;
}

function SendLinkForm() {
  const { t } = useTranslation();
  const resetPassword = useAuthStore((state) => state.resetPassword);
  const [isSent, setIsSent] = useState(false);
  const form = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" }
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: ForgotPasswordFormValues) {
    try {
      await resetPassword(values.email);
      setIsSent(true);
    } catch (error) {
      form.setError("root", { message: authErrorMessage(error, t) });
    }
  }

  return (
    <AuthPage title={t("authResetTitle")} subtitle={t("authResetSubtitle")} backTo={ROUTES.login}>
      {isSent ? (
        <FormMessage tone="success">{t("authResetEmailSent")}</FormMessage>
      ) : (
        <form className="grid gap-4" noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
          <FieldShell label={t("authEmailLabel")} htmlFor="email" error={errors.email && t(errors.email.message!)}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder={t("authEmailHint")}
              hasError={Boolean(errors.email)}
              {...form.register("email")}
            />
          </FieldShell>
          {errors.root ? <FormMessage tone="error">{errors.root.message}</FormMessage> : null}
          <Button type="submit" size="lg" isLoading={isSubmitting}>
            {t("authResetButton")}
          </Button>
        </form>
      )}
    </AuthPage>
  );
}

function NewPasswordForm() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const setNewPassword = useAuthStore((state) => state.setNewPassword);
  const form = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" }
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: NewPasswordFormValues) {
    try {
      await setNewPassword(values.password);
      toast.success(t("authPasswordChanged"));
      navigate(ROUTES.dashboard, { replace: true });
    } catch (error) {
      form.setError("root", { message: authErrorMessage(error, t) });
    }
  }

  return (
    <AuthPage title={t("authNewPasswordTitle")}>
      <form className="grid gap-4" noValidate onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldShell
          label={t("authPasswordLabel")}
          htmlFor="password"
          error={errors.password && t(errors.password.message!)}
        >
          <PasswordInput
            id="password"
            autoComplete="new-password"
            placeholder={t("authPasswordHint")}
            hasError={Boolean(errors.password)}
            {...form.register("password")}
          />
        </FieldShell>
        <FieldShell
          label={t("authConfirmPasswordLabel")}
          htmlFor="confirmPassword"
          error={errors.confirmPassword && t(errors.confirmPassword.message!)}
        >
          <PasswordInput
            id="confirmPassword"
            autoComplete="new-password"
            placeholder={t("authConfirmPasswordHint")}
            hasError={Boolean(errors.confirmPassword)}
            {...form.register("confirmPassword")}
          />
        </FieldShell>
        {errors.root ? <FormMessage tone="error">{errors.root.message}</FormMessage> : null}
        <Button type="submit" size="lg" isLoading={isSubmitting}>
          {t("save")}
        </Button>
      </form>
    </AuthPage>
  );
}
