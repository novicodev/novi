import { describe, expect, it } from "vitest";
import { matchesIntakeImageSignature } from "./intake-image";
describe("public intake image validation", () => {
  it("rejects markup renamed as an image and truncated content", () => {
    for (const mime of ["image/jpeg", "image/png", "image/gif", "image/webp"]) {
      expect(matchesIntakeImageSignature(mime, new TextEncoder().encode("<script>alert(1)</script>"))).toBe(false);
      expect(matchesIntakeImageSignature(mime, new Uint8Array())).toBe(false);
    }
  });
  it("matches each approved image signature only to its declared MIME", () => {
    const cases = [
      ["image/jpeg", new Uint8Array([255,216,255])],
      ["image/png", new Uint8Array([137,80,78,71,13,10,26,10])],
      ["image/gif", new TextEncoder().encode("GIF89a")],
      ["image/webp", new TextEncoder().encode("RIFF1234WEBP")],
    ] as const;
    for (const [mime, bytes] of cases) {
      expect(matchesIntakeImageSignature(mime, bytes)).toBe(true);
      for (const [other] of cases) if (other !== mime) expect(matchesIntakeImageSignature(other, bytes)).toBe(false);
    }
  });
});
