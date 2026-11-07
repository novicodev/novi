import { describe, expect, it } from "vitest";
import { activationProgress, type ActivationEvidence } from "./activationProgress";

const evidence: ActivationEvidence = { ready: true, guestAllowed: false, accepted: true, cancelled: false, total: 100000, deposit: 50000, confirmedAddons: [], requestedAddons: [], orderUpdatedAt: "2026-11-07T00:00:00Z" };
const progress = (changes: Partial<ActivationEvidence> = {}, paidAmount: number | null = 0, access = false) => activationProgress({ ...evidence, ready: paidAmount !== null && paidAmount >= (changes.deposit ?? changes.total ?? 50000), ...changes }, paidAmount, access);

describe("administrative activation progress", () => {
  it.each([[null, 100000], [50000, 50000], [34000, 34000]])("uses the current deposit %s or total as threshold", (deposit, threshold) => {
    expect(progress({ deposit }, 10000)).toMatchObject({ threshold, missing: threshold - 10000, next: "payment" });
  });
  it("keeps unknown price and failed payment reads unknown", () => {
    expect(progress({ total: null })).toMatchObject({ threshold: null, missing: null, next: "scope" });
    expect(progress({}, null)).toMatchObject({ missing: null, next: "reload" });
    expect(activationProgress(null, 50000, false).next).toBe("reload");
  });
  it("accepts zero, exact threshold and overpayment without inventing a balance", () => {
    expect(progress({ total: 0, deposit: null, ready: true })).toMatchObject({ threshold: 0, missing: 0, next: "activate" });
    expect(progress({}, 50000)).toMatchObject({ missing: 0, next: "activate" });
    expect(progress({}, 150000)).toMatchObject({ missing: 0, next: "activate" });
  });
  it("requires accepted scope and the canonical gate even when paid", () => {
    expect(progress({ cancelled: true }, 100000).next).toBe("scope");
    expect(progress({ accepted: false }, 100000).next).toBe("scope");
    expect(progress({ confirmedAddons: null }, 100000).next).toBe("scope");
    expect(progress({ ready: false }, 100000).next).toBe("review");
  });
  it("preserves existing historical access but surfaces invalidating corrections", () => {
    expect(progress({ accepted: false, confirmedAddons: null, total: null, ready: true }, 0, true).next).toBe("access");
    expect(progress({ ready: false }, 0, true).next).toBe("payment");
    expect(progress({ cancelled: true, ready: false }, 50000, true).next).toBe("scope");
  });
  it("recognizes canonical exceptions without fabricating payment", () => {
    expect(progress({ ready: true }, 0).next).toBe("activate");
    expect(progress({ ready: false }, 0).next).toBe("payment");
  });
});
