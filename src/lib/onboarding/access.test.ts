import { describe, expect, it } from "vitest";
import { generateOnboardingToken, hashOnboardingToken, onboardingPath } from "./access";

describe("private project onboarding tokens", () => {
  it("generates opaque high-entropy tokens and stores only a stable hash", () => {
    const first = generateOnboardingToken();
    const second = generateOnboardingToken();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(40);
    expect(hashOnboardingToken(first)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashOnboardingToken(first)).toBe(hashOnboardingToken(first));
    expect(hashOnboardingToken(first)).not.toContain(first);
  });

  it("builds the private re-openable route without leaking into the public request path", () => {
    expect(onboardingPath("abc_123")).toBe("/start/abc_123");
    expect(onboardingPath("a/b")).toBe("/start/a%2Fb");
  });

  it("token hash is deterministic and indistinct for revoked/invalid", () => {
    const token = generateOnboardingToken();
    const hash = hashOnboardingToken(token);
    expect(hashOnboardingToken(token)).toBe(hash);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    // Different tokens give different hashes
    expect(hashOnboardingToken(generateOnboardingToken())).not.toBe(hash);
  });

  it("onboardingPath encodes special characters safely", () => {
    expect(onboardingPath("a b")).toBe("/start/a%20b");
    expect(onboardingPath("a+b=c")).toBe("/start/a%2Bb%3Dc");
  });
});
