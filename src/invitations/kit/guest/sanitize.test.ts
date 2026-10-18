import { describe, it, expect } from "vitest";
import { resolveGuestDisplay, sanitizeGuest } from "./sanitize";

describe("sanitizeGuest", () => {
  it("returns null for null/undefined/empty/whitespace", () => {
    expect(sanitizeGuest(null)).toBeNull();
    expect(sanitizeGuest(undefined)).toBeNull();
    expect(sanitizeGuest("")).toBeNull();
    expect(sanitizeGuest("   ")).toBeNull();
  });

  it("trims whitespace", () => {
    expect(sanitizeGuest("  Ana  ")).toBe("Ana");
    expect(sanitizeGuest("  Ana María  ")).toBe("Ana María");
  });

  it("slices to 80ch", () => {
    const long = "a".repeat(120);
    const result = sanitizeGuest(long);
    expect(result).not.toBeNull();
    expect(result!.length).toBe(80);
    const withSpaces = `  ${"b".repeat(90)}   `;
    expect(sanitizeGuest(withSpaces)!.length).toBe(80);
  });

  it("keeps exactly 80ch when trimmed input is 90", () => {
    const raw = ` ${"x".repeat(85)}  extra `;
    const result = sanitizeGuest(raw);
    expect(result!.length).toBe(80);
  });

  it("returns short string unchanged after trim", () => {
    expect(sanitizeGuest("Ana María López")).toBe("Ana María López");
  });
});

describe("resolveGuestDisplay (server identity wins, ?guest= fallback)", () => {
  it("prefers a non-empty identityName over the query guest", () => {
    expect(resolveGuestDisplay("Ana Servidor", "Guest Query")).toBe("Ana Servidor");
  });

  it("falls back to the query guest when identityName is null/undefined", () => {
    expect(resolveGuestDisplay(null, "Ana Query")).toBe("Ana Query");
    expect(resolveGuestDisplay(undefined, "Ana Query")).toBe("Ana Query");
  });

  it("falls back to the query guest when identityName is empty/whitespace", () => {
    expect(resolveGuestDisplay("   ", "Ana Query")).toBe("Ana Query");
    expect(resolveGuestDisplay("", "Ana Query")).toBe("Ana Query");
  });

  it("returns null when both sources are absent", () => {
    expect(resolveGuestDisplay(null, null)).toBeNull();
    expect(resolveGuestDisplay(undefined, undefined)).toBeNull();
    expect(resolveGuestDisplay("  ", "  ")).toBeNull();
  });

  it("applies the 80ch slice to the server identity too", () => {
    const long = "a".repeat(120);
    expect(resolveGuestDisplay(long, "Query")!.length).toBe(80);
  });

  it("trims the server identity", () => {
    expect(resolveGuestDisplay("  Ana María  ", null)).toBe("Ana María");
  });
});
