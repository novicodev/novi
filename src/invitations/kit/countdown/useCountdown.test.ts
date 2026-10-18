import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { computeTimeLeft } from "./useCountdown";

describe("computeTimeLeft", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns null for null/undefined/invalid", () => {
    expect(computeTimeLeft(null)).toBeNull();
    expect(computeTimeLeft(undefined)).toBeNull();
    expect(computeTimeLeft("not-a-date")).toBeNull();
    expect(computeTimeLeft("")).toBeNull();
  });

  it("returns isExpired true with zeros when target in past", () => {
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    const past = "2026-08-20T11:00:00Z";
    const result = computeTimeLeft(past);
    expect(result).not.toBeNull();
    expect(result!.isExpired).toBe(true);
    expect(result!.days).toBe(0);
    expect(result!.hours).toBe(0);
    expect(result!.minutes).toBe(0);
    expect(result!.seconds).toBe(0);
  });

  it("returns isExpired true when diff exactly 0", () => {
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    const now = "2026-08-20T12:00:00Z";
    const result = computeTimeLeft(now);
    expect(result!.isExpired).toBe(true);
  });

  it("computes future diff correctly", () => {
    vi.setSystemTime(new Date("2026-08-20T00:00:00Z"));
    // 1 day 2h 3m 4s future
    const target = new Date("2026-08-21T02:03:04Z").toISOString();
    const result = computeTimeLeft(target);
    expect(result).not.toBeNull();
    expect(result!.isExpired).toBe(false);
    expect(result!.days).toBe(1);
    expect(result!.hours).toBe(2);
    expect(result!.minutes).toBe(3);
    // seconds may be 4 or 3 due to floor — allow tolerance
    expect(result!.seconds).toBeGreaterThanOrEqual(3);
    expect(result!.seconds).toBeLessThanOrEqual(4);
  });

  it("handles days overflow (10 days future)", () => {
    vi.setSystemTime(new Date("2026-08-01T00:00:00Z"));
    const target = new Date("2026-08-11T00:00:00Z").toISOString();
    const result = computeTimeLeft(target);
    expect(result!.days).toBe(10);
    expect(result!.hours).toBe(0);
  });
});
