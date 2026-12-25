import { parseISO } from "date-fns";
import i18n from "@/i18n";
import { DEFAULT_CURRENCY, SUPPORTED_CURRENCIES } from "@/lib/constants";
import { toDateInputValue } from "@/utils/date-utils";

export function getLocale() {
  return i18n.language === "fr" ? "fr-FR" : "en-GB";
}

/** The number alone, for places where the currency is already clear. */
export function formatAmount(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(rounded === 0 ? 0 : rounded);
}

/** "FCFA 2,500" or "$2,500", like the mobile app. */
export function formatCurrency(value: number, currencyCode: string = DEFAULT_CURRENCY) {
  const symbol = getCurrencySymbol(currencyCode);
  const separator = symbol.length > 1 ? "\u00a0" : "";
  const sign = value < 0 ? "-" : "";
  return `${sign}${symbol}${separator}${formatAmount(Math.abs(value))}`;
}

export function getCurrencySymbol(currencyCode: string) {
  return SUPPORTED_CURRENCIES.find((item) => item.code === currencyCode)?.symbol ?? currencyCode;
}

/** "Today", "Yesterday" or a short date. Takes a plain yyyy-MM-dd day. */
export function formatDay(day: string, { long = false } = {}) {
  const today = new Date();
  if (day === toDateInputValue(today)) return i18n.t("dateToday");

  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (day === toDateInputValue(yesterday)) return i18n.t("yesterday");

  const date = parseISO(day);
  const isThisYear = date.getFullYear() === today.getFullYear();
  return formatDate(date, {
    weekday: long ? "short" : undefined,
    day: "numeric",
    month: long ? "long" : "short",
    year: isThisYear ? undefined : "numeric"
  });
}

export function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(getLocale(), options).format(date);
}
