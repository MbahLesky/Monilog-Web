import { getLocale } from "@/utils/formatting";

export function getGroupMark() {
  return getLocale().startsWith("fr") ? " " : ",";
}

/** What the person typed, regrouped as "12,500.5" (or "12 500,5" in French). */
export function formatAmountText(text: string, { allowNegative = false } = {}) {
  const isFrench = getLocale().startsWith("fr");
  const decimalMark = isFrench ? "," : ".";
  const groupMark = getGroupMark();

  const cleaned = (isFrench ? text.replace(/\./g, ",") : text.replace(/,/g, "")).replace(
    isFrench ? /[^\d,]/g : /[^\d.]/g,
    ""
  );
  const markAt = cleaned.indexOf(decimalMark);
  const whole = (markAt === -1 ? cleaned : cleaned.slice(0, markAt)).replace(/^0+(?=\d)/, "").slice(0, 12);
  const decimals = markAt === -1 ? null : cleaned.slice(markAt).replace(/\D/g, "").slice(0, 2);
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, groupMark);
  const sign = allowNegative && text.trim().startsWith("-") ? "-" : "";

  return sign + (decimals === null ? grouped : `${grouped || "0"}${decimalMark}${decimals}`);
}

/** Null when there is no number yet. */
export function parseAmountText(text: string): number | null {
  const isFrench = getLocale().startsWith("fr");
  const plain = isFrench ? text.replace(/\s/g, "").replace(",", ".") : text.replace(/,/g, "");
  if (!/\d/.test(plain)) return null;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

export function amountToText(value: number | null | undefined) {
  if (value === null || value === undefined) return "";
  const text = String(Math.round(value * 100) / 100);
  return formatAmountText(getLocale().startsWith("fr") ? text.replace(".", ",") : text, { allowNegative: true });
}
