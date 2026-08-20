import { describe, it, expect } from "vitest";
import {
  BLOCKED_SLUGS,
  generateSlug,
  isBlockedSlug,
  isValidSlug,
  SLUG_REGEX,
  validateSlug,
} from "./slug";

describe("slug — SLUG_REGEX", () => {
  it("accepts valid slugs", () => {
    expect(SLUG_REGEX.test("hola")).toBe(true);
    expect(SLUG_REGEX.test("mi-evento-2026")).toBe(true);
    expect(SLUG_REGEX.test("abc123")).toBe(true);
    expect(SLUG_REGEX.test("a-b-c")).toBe(true);
  });

  it("rejects invalid shapes", () => {
    expect(SLUG_REGEX.test("-hola")).toBe(false);
    expect(SLUG_REGEX.test("hola-")).toBe(false);
    expect(SLUG_REGEX.test("hola--mundo")).toBe(false);
    expect(SLUG_REGEX.test("Hola")).toBe(false);
    expect(SLUG_REGEX.test("hola_mundo")).toBe(false);
    expect(SLUG_REGEX.test("hola mundo")).toBe(false);
  });
});

describe("slug — blocklist", () => {
  it("blocks known slugs case-insensitively", () => {
    for (const s of BLOCKED_SLUGS) {
      expect(isBlockedSlug(s)).toBe(true);
      expect(isBlockedSlug(s.toUpperCase())).toBe(true);
    }
  });

  it("does not block regular slugs", () => {
    expect(isBlockedSlug("valentina-xv")).toBe(false);
    expect(isBlockedSlug("mi-fiesta")).toBe(false);
  });
});

describe("slug — isValidSlug", () => {
  it("enforces 3–60 length", () => {
    expect(isValidSlug("ab")).toBe(false);
    expect(isValidSlug("abc")).toBe(true);
    expect(isValidSlug("a".repeat(60))).toBe(true);
    expect(isValidSlug("a".repeat(61))).toBe(false);
  });

  it("enforces regex", () => {
    expect(isValidSlug("valid-slug")).toBe(true);
    expect(isValidSlug("Invalid")).toBe(false);
  });
});

describe("slug — validateSlug", () => {
  it("returns BLOCKED_SLUG before length/format", () => {
    expect(validateSlug("admin")).toEqual({ valid: false, reason: "BLOCKED_SLUG" });
  });

  it("returns INVALID_LENGTH", () => {
    expect(validateSlug("ab")).toEqual({ valid: false, reason: "INVALID_LENGTH" });
  });

  it("returns INVALID_FORMAT", () => {
    expect(validateSlug("ab-")).toEqual({ valid: false, reason: "INVALID_FORMAT" });
  });

  it("returns valid true for good slug", () => {
    expect(validateSlug("valentina-xv-2026")).toEqual({ valid: true });
  });
});

describe("slug — generateSlug", () => {
  it("lowercases and replaces non-alnum with dash", () => {
    expect(generateSlug("Valentina XV")).toBe("valentina-xv");
    expect(generateSlug("  Hola Mundo  ")).toBe("hola-mundo");
  });

  it("strips diacritics", () => {
    expect(generateSlug("Fiesta de José")).toBe("fiesta-de-jose");
  });

  it("collapses multiple dashes and trims", () => {
    expect(generateSlug("hola---mundo")).toBe("hola-mundo");
    expect(generateSlug("--hola--")).toBe("hola");
  });

  it("falls back to evento on empty", () => {
    expect(generateSlug("   ")).toBe("evento");
    expect(generateSlug("---")).toBe("evento");
  });

  it("handles mixed separators", () => {
    expect(generateSlug("a_b.c d")).toBe("a-b-c-d");
  });
});
