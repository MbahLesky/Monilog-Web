import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthDivider } from "@/features/auth/auth-divider";
import { GoogleAuthButton } from "@/features/auth/google-auth-button";
import { useAuthStore } from "@/store/auth-store";

/** The Google button and the "or" above the email form. */
export function GoogleSignIn({ onError }: { onError: (message: string) => void }) {
  const { t } = useTranslation();
  const signInWithGoogle = useAuthStore((state) => state.signInWithGoogle);
  const [isLoading, setIsLoading] = useState(false);

  async function handleClick() {
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch {
      onError(t("authErrorGoogleFailed"));
      setIsLoading(false);
    }
  }

  return (
    <>
      <GoogleAuthButton
        label={t("authContinueWithGoogle")}
        isLoading={isLoading}
        onClick={() => void handleClick()}
      />
      <AuthDivider label={t("authOrDivider")} />
    </>
  );
}
