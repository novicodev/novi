import { afterEach, describe, expect, it, vi } from "vitest";
import { formatCopInput, parseCopInput, todayInBogota } from "./RegisterManualPaymentForm";

afterEach(() => vi.useRealTimers());

describe("manual payment amount input", () => {
  it("accepts natural Colombian separators and displays grouped COP digits", () => {
    expect(parseCopInput("50.000")).toBe(50_000);
    expect(parseCopInput("50,000")).toBe(50_000);
    expect(formatCopInput("50000")).toContain("50.000");
  });

  it("rejects empty, zero and out-of-contract amounts", () => {
    expect(parseCopInput("")).toBeNull();
    expect(parseCopInput("0")).toBeNull();
    expect(parseCopInput("1.5")).toBe(15);
    expect(parseCopInput("99999999999999")).toBeNull();
  });

  it("defaults the payment date to the Bogota calendar date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-11T02:00:00.000Z"));
    expect(todayInBogota()).toBe("2026-09-10");
  });
});

vi.mock("@/lib/analytics/capi-immediate", () => ({ scheduleCapiPurchase: vi.fn() }));
