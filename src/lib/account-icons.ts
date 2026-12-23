import { Banknote, CreditCard, Landmark, PiggyBank, Smartphone, Wallet, type LucideIcon } from "lucide-react";
import type { AccountType } from "@/types";

const ICONS: Record<AccountType, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  mobile_money: Smartphone,
  credit: CreditCard,
  savings: PiggyBank,
  other: Wallet
};

export function getAccountIcon(type: AccountType) {
  return ICONS[type] ?? Wallet;
}

/** People name accounts freely, so the usual names get their own icon and type. */
export function guessAccountType(name: string): AccountType {
  const text = name.toLowerCase();
  if (/mobile|momo|orange|mtn|wave|m-?pesa/.test(text)) return "mobile_money";
  if (/bank|banque/.test(text)) return "bank";
  if (/cash|esp[eè]ces/.test(text)) return "cash";
  if (/sav|[ée]pargne/.test(text)) return "savings";
  if (/credit|cr[ée]dit|card|carte/.test(text)) return "credit";
  return "other";
}
