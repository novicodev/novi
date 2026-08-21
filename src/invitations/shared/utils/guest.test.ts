import { describe, it, expect } from "vitest";
import { sanitizeGuest } from "./guest";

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
