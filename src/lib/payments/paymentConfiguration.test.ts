import { describe, expect, it } from "vitest";
import { readPaymentConfiguration, suggestedDeposit } from "./paymentConfiguration";

describe("saved payment configuration", () => {
  it.each(["full", "half", "custom"])("preserves the saved %s mode and amount", (mode) => {
    expect(readPaymentConfiguration({ version: 1, payment: { mode, amount: 49951 } }, 49951)).toEqual({ mode, amount: 49951 });
  });
  it("keeps legacy amounts without inventing a mode", () => {
    expect(readPaymentConfiguration(null, 25000)).toEqual({ mode: null, amount: 25000 });
    expect(readPaymentConfiguration(null, null)).toBeNull();
    expect(readPaymentConfiguration({ version: 1, payment: { mode: "invalid", amount: 100 } }, null)).toBeNull();
  });
  it("uses the current persisted threshold even if the snapshot amount differs", () => {
    expect(readPaymentConfiguration({ version: 1, payment: { mode: "half", amount: 50000 } }, 45000)).toEqual({ mode: "half", amount: 45000 });
  });
  it("only suggests the uncovered amount and never suggests zero payments", () => {
    expect(suggestedDeposit({ mode: "half", amount: 49951 }, 10000)).toBe("39951");
    expect(suggestedDeposit({ mode: "custom", amount: 0 }, 0)).toBe("");
    expect(suggestedDeposit({ mode: "full", amount: 50000 }, 60000)).toBe("");
    expect(suggestedDeposit(null, 0)).toBe("");
  });
});
