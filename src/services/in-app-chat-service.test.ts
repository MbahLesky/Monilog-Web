import { describe, expect, it } from "vitest";
import { parseChatEntry } from "@/services/in-app-chat-service";

describe("parseChatEntry", () => {
  it.each([
    ["-2500 taxi", "expense", 2500, "taxi"],
    ["2500 lunch with Awa", "expense", 2500, "lunch with Awa"],
    ["+50 000 salary", "income", 50000, "salary"],
    ["5,000 food", "expense", 5000, "food"],
    ["1.250,50 rent", "expense", 1250.5, "rent"],
    ["12.5 coffee", "expense", 12.5, "coffee"]
  ])("reads %s", (text, type, amount, note) => {
    expect(parseChatEntry(text)).toEqual({ type, amount, note });
  });

  it.each(["hello", "2500", "0 food"])("ignores %s", (text) => {
    expect(parseChatEntry(text)).toBeNull();
  });
});
