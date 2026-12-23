import { afterEach, describe, expect, it } from "vitest";
import i18n from "@/i18n";
import { amountToText, formatAmountText, parseAmountText } from "@/utils/amount-input";
import { toLedgerDay } from "@/utils/date-utils";

describe("amounts", () => {
  afterEach(() => i18n.changeLanguage("en"));

  it("groups thousands while typing", async () => {
    await i18n.changeLanguage("en");
    expect(formatAmountText("1234567")).toBe("1,234,567");
    expect(formatAmountText("12a.505")).toBe("12.50");
    expect(parseAmountText("1,234.5")).toBe(1234.5);
    expect(parseAmountText("")).toBeNull();
  });

  it("follows French marks", async () => {
    await i18n.changeLanguage("fr");
    const text = amountToText(1234.5);
    expect(text).toMatch(/^1\s234,5$/);
    expect(parseAmountText(text)).toBe(1234.5);
  });
});

describe("toLedgerDay", () => {
  it("keeps the day of a plain date or midnight UTC", () => {
    expect(toLedgerDay("2026-12-23")).toBe("2026-12-23");
    expect(toLedgerDay("2026-12-23T00:00:00+00:00")).toBe("2026-12-23");
  });
});
