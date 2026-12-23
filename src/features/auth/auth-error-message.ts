import type { TFunction } from "i18next";

/** Turns an answer from the sign-in server into a sentence for the person. */
export function authErrorMessage(error: unknown, t: TFunction): string {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  const message = error instanceof Error ? error.message.toLowerCase() : "";

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return t("authErrorInvalidCredentials");
  }
  if (code === "user_already_exists" || code === "email_exists" || message.includes("already registered")) {
    return t("authErrorEmailInUse");
  }
  if (code === "weak_password") return t("authErrorWeakPassword");
  if (code === "same_password") return t("authErrorSamePassword");
  if (code === "email_not_confirmed") return t("authErrorEmailNotConfirmed");
  if (code === "email_address_invalid" || code === "validation_failed") return t("authErrorInvalidEmail");
  if (code.includes("rate_limit") || message.includes("rate limit")) return t("authErrorTooManyRequests");
  if (code === "user_banned") return t("authErrorUserDisabled");
  if (message.includes("fetch") || message.includes("network")) return t("authErrorNetwork");
  return t("authErrorUnknown");
}
