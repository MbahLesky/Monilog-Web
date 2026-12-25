import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { FieldShell } from "@/components/forms/field-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authErrorMessage } from "@/features/auth/auth-error-message";
import { AuthPage, FormMessage } from "@/features/auth/auth-page";
import { GoogleSignIn } from "@/features/auth/google-sign-in";
import { PasswordInput } from "@/features/auth/password-input";
import { registerSchema, type RegisterFormValues } from "@/features/auth/schemas";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";

export function RegisterPage() {
  const { t } = useTranslation();
  const signUp = useAuthStore((state) => state.signUp);
  const isGuest = useAuthStore((state) => state.isGuest);
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" }
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: RegisterFormValues) {
    try {
      const isReady = await signUp(values.email, values.password);
      if (!isReady) setEmailToConfirm(values.email);
    } catch (error) {
      form.setError("root", { message: authErrorMessage(error, t) });
    }
  }

  if (emailToConfirm) {
    return (
      <AuthPage title={t("authCheckInboxTitle")} backTo={ROUTES.welcome}>
        <FormMessage tone="success">{t("authCheckInboxBody", { email: emailToConfirm })}</FormMessage>
      </AuthPage>
    );
  }

  return (
    <AuthPage
      title={t("authSignUpTitle")}
      subtitle={isGuest ? t("authKeepRecords") : undefined}
      backTo={isGuest ? ROUTES.settings : ROUTES.welcome}
    >
      <GoogleSignIn onError={(message) => form.setError("root", { message })} />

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
          {t("authSignUpButton")}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {t("authHaveAccountQuestion")}{" "}
        <Link to={ROUTES.login} className="font-medium text-primary">
          {t("authSignInLink")}
        </Link>
      </p>
    </AuthPage>
  );
}
