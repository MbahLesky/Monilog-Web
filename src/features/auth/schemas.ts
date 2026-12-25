import { z } from "zod";

// Messages are translation keys: the pages show t(message).
const email = z.string().trim().min(1, "authEmailRequired").email("authEmailInvalid");
const newPassword = z.string().min(8, "authPasswordTooShort");

const samePasswords = {
  path: ["confirmPassword"],
  message: "authPasswordsDontMatch"
};

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "authPasswordRequired")
});

export const registerSchema = z
  .object({ email, password: newPassword, confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, samePasswords);

export const forgotPasswordSchema = z.object({ email });

export const newPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, samePasswords);

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>;
