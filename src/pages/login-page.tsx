import { zodResolver } from "@hookform/resolvers/zod";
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
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";

export function LoginPage() {
  const { t } = useTranslation();
  const signIn = useAuthStore((state) => state.signIn);
  const isGuest = useAuthStore((state) => state.isGuest);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" }
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: LoginFormValues) {
    try {
      await signIn(values.email, values.password);
    } catch (error) {
      form.setError("root", { message: authErrorMessage(error, t) });
    }
  }

  return (
    <AuthPage title={t("authSignInTitle")} backTo={isGuest ? ROUTES.settings : ROUTES.welcome}>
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
            autoComplete="current-password"
            hasError={Boolean(errors.password)}
            {...form.register("password")}
          />
        </FieldShell>
        <Link to={ROUTES.resetPassword} className="-mt-1 justify-self-end py-1 text-sm font-medium text-primary">
          {t("authForgotPassword")}
        </Link>
        {errors.root ? <FormMessage tone="error">{errors.root.message}</FormMessage> : null}
        <Button type="submit" size="lg" isLoading={isSubmitting}>
          {t("authSignInButton")}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {t("authNoAccountQuestion")}{" "}
        <Link to={ROUTES.register} className="font-medium text-primary">
          {t("authCreateAccountLink")}
        </Link>
      </p>
    </AuthPage>
  );
}
