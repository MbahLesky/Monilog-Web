import { z } from "zod";

// Messages are translation keys: the page shows t(message).
export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "chooseAccountBeforeSaving"),
    toAccountId: z.string().min(1, "chooseAccountBeforeSaving"),
    amount: z.coerce.number().positive("enterAmount"),
    sourceFee: z.coerce.number().min(0, "enterValidFees").default(0),
    destinationFee: z.coerce.number().min(0, "enterValidFees").default(0),
    transferDate: z.string().min(1, "chooseDate"),
    description: z.string().max(140, "noteTooLong").default("")
  })
  .refine((value) => value.fromAccountId !== value.toAccountId, {
    path: ["toAccountId"],
    message: "chooseTwoAccounts"
  })
  .refine((value) => value.destinationFee <= value.amount, {
    path: ["destinationFee"],
    message: "feeTooHigh"
  });

export type TransferFormValues = z.infer<typeof transferSchema>;
