import { describe, expect, it } from "vitest";
import { generateToken, isTokenShape, validateToken } from "./token";

// Literal alphabet — intentionally NOT derived from TOKEN_REGEX, so a drift
// between the implementation's charset and the test's expectation fails.
const URL_SAFE_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";

describe("guest-rsvp token — generateToken", () => {
  it("returns a 24-char token using only the base64url alphabet", () => {
    const token = generateToken();
    expect(token).toHaveLength(24);
    for (const ch of token) {
      expect(URL_SAFE_ALPHABET).toContain(ch);
    }
  });

  it("produces no base64url padding or ambiguous characters", () => {
    for (let i = 0; i < 200; i++) {
      const token = generateToken();
      expect(token).not.toMatch(/[+/=]/);
      expect(token).not.toMatch(/[\s]/);
    }
  });

  it("produces unique tokens (no sequential IDs)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      seen.add(generateToken());
    }
    expect(seen.size).toBe(1000);
  });
});

describe("guest-rsvp token — isTokenShape", () => {
  it("accepts tokens of 24 and 64 chars", () => {
    expect(isTokenShape("a".repeat(24))).toBe(true);
    expect(isTokenShape("A".repeat(64))).toBe(true);
    expect(isTokenShape(generateToken())).toBe(true);
  });

  it("rejects out-of-bound lengths", () => {
    expect(isTokenShape("a".repeat(23))).toBe(false);
    expect(isTokenShape("a".repeat(65))).toBe(false);
    expect(isTokenShape("")).toBe(false);
  });

  it("rejects non-url-safe characters", () => {
    expect(isTokenShape(`a${"="}${"a".repeat(22)}`)).toBe(false);
    expect(isTokenShape(`a${"+"}${"a".repeat(22)}`)).toBe(false);
    expect(isTokenShape(`a${"/"}${"a".repeat(22)}`)).toBe(false);
    expect(isTokenShape(`a ${"a".repeat(23)}`)).toBe(false);
  });

  it("rejects non-strings (e.g. searchParams array)", () => {
    expect(isTokenShape(["abc"])).toBe(false);
    expect(isTokenShape(undefined)).toBe(false);
    expect(isTokenShape(null)).toBe(false);
  });
});

describe("guest-rsvp token — validateToken", () => {
  it("returns valid true for a well-formed token", () => {
    expect(validateToken(generateToken())).toEqual({ valid: true });
    expect(validateToken("b".repeat(64))).toEqual({ valid: true });
  });

  it("rejects tokens shorter than 24 chars with INVALID_LENGTH", () => {
    expect(validateToken("a".repeat(23))).toEqual({
      valid: false,
      reason: "INVALID_LENGTH",
    });
    expect(validateToken("abc")).toEqual({ valid: false, reason: "INVALID_LENGTH" });
  });

  it("rejects tokens longer than 64 chars with INVALID_LENGTH", () => {
    expect(validateToken("a".repeat(65))).toEqual({
      valid: false,
      reason: "INVALID_LENGTH",
    });
  });

  it("rejects invalid charset with INVALID_FORMAT", () => {
    expect(validateToken(`x${"="}${"x".repeat(23)}`)).toEqual({
      valid: false,
      reason: "INVALID_FORMAT",
    });
    expect(validateToken("x".repeat(24).replace(/x/, " "))).toEqual({
      valid: false,
      reason: "INVALID_FORMAT",
    });
  });

  it("rejects non-strings with INVALID_FORMAT", () => {
    expect(validateToken(undefined)).toEqual({ valid: false, reason: "INVALID_FORMAT" });
    expect(validateToken(["tok"])).toEqual({ valid: false, reason: "INVALID_FORMAT" });
  });
});
