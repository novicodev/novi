import { describe, expect, it } from "vitest";
import { fingerprintRuntimeSource } from "./sourceFingerprint";

describe("fingerprintRuntimeSource", () => {
  it("is stable across object key order while preserving array order", () => {
    expect(fingerprintRuntimeSource({ b: 2, a: { d: 4, c: 3 } })).toBe(
      fingerprintRuntimeSource({ a: { c: 3, d: 4 }, b: 2 }),
    );
    expect(fingerprintRuntimeSource(["hero", "gallery"])).not.toBe(
      fingerprintRuntimeSource(["gallery", "hero"]),
    );
  });

  it("changes when a source value changes", () => {
    expect(fingerprintRuntimeSource({ revision: 1 })).not.toBe(
      fingerprintRuntimeSource({ revision: 2 }),
    );
  });
});
