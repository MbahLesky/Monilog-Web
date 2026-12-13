import { describe, expect, it } from "vitest";
import { buildWhatsAppLinkUrl, formatRemaining } from "./whatsapp-link";

describe("buildWhatsAppLinkUrl", () => {
  it("prefills the LINK command for the bot number", () => {
    expect(buildWhatsAppLinkUrl("237670000000", "012345")).toBe(
      "https://wa.me/237670000000?text=LINK%20012345"
    );
  });

  it("returns null when no bot number is configured", () => {
    expect(buildWhatsAppLinkUrl("", "012345")).toBeNull();
  });
});

describe("formatRemaining", () => {
  it("formats minutes and seconds and clamps at zero", () => {
    expect(formatRemaining(15 * 60 * 1000)).toBe("15:00");
    expect(formatRemaining(61_000)).toBe("1:01");
    expect(formatRemaining(-5)).toBe("0:00");
  });
});
