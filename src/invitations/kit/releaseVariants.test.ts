import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { rosaCeremonialManifest } from "../templates/rosa-ceremonial/v1/manifest";
import { xvRomanticoManifest } from "../templates/xv-romantico/v1/manifest";
import { rosaV1Components, resolveRosaPresentation } from "../templates/rosa-ceremonial/v1/presentation";
import { xvRomanticoV1Components, resolveXvRomanticoPresentation } from "../templates/xv-romantico/v1/presentation";
import { resolveComponentVariant } from "./variants";

describe("release-owned component recipes", () => {
  it("declares only executable variants and keeps defaults within the release allowlist", () => {
    expect(rosaCeremonialManifest.components).toEqual(rosaV1Components);
    expect(xvRomanticoManifest.components).toEqual(xvRomanticoV1Components);
    for (const manifest of [rosaCeremonialManifest, xvRomanticoManifest]) {
      for (const variant of manifest.components.hero.supported) expect(resolveComponentVariant("hero", variant, manifest.components.hero.supported)).toBe(variant);
      for (const variant of manifest.components.countdown.supported) expect(resolveComponentVariant("countdown", variant, manifest.components.countdown.supported)).toBe(variant);
      expect(resolveComponentVariant("hero", manifest.components.hero.default, manifest.components.hero.supported)).toBe("centered-artwork");
      expect(manifest.components.countdown.default).toBe("classic");
    }
    expect(() => resolveComponentVariant("hero", "split-portrait", xvRomanticoManifest.components.hero.supported)).toThrow(/Unsupported/);
    expect(resolveRosaPresentation(false)).toEqual({ hero: "centered-artwork", countdown: "classic" });
    expect(resolveRosaPresentation(true)).toEqual({ hero: "split-portrait", countdown: "classic" });
    expect(resolveXvRomanticoPresentation()).toEqual({ hero: "centered-artwork", countdown: "classic" });
  });
  it("projects historical documents independently of future manifest defaults", async () => {
    vi.resetModules();
    vi.doMock("../templates/rosa-ceremonial/v1/manifest", async (importOriginal) => {
      const original = await importOriginal<typeof import("../templates/rosa-ceremonial/v1/manifest")>();
      return { ...original, rosaCeremonialManifest: { ...original.rosaCeremonialManifest, components: { hero: { supported: ["split-portrait"], default: "split-portrait" }, countdown: { supported: ["editorial"], default: "editorial" } } } };
    });
    try {
      const { projectRosa } = await import("../templates/rosa-ceremonial/v1/project");
      const { compileRosa } = await import("../templates/rosa-ceremonial/v1/compile");
      const { rosaFixtureInput } = await import("../templates/rosa-ceremonial/v1/fixtures");
      const result = compileRosa(rosaFixtureInput());
      if (!result.ok) throw new Error("fixture");
      expect(projectRosa({ config: result.data, assets: [] }).presentation).toEqual({ hero: "centered-artwork", countdown: "classic" });
      expect(projectRosa({ config: result.data, assets: [{ src: "/portrait.webp", path: "runtime/synthetic/portrait.webp", role: "hero", alt: "Sintético" }] }).presentation).toEqual({ hero: "split-portrait", countdown: "classic" });
    } finally {
      vi.doUnmock("../templates/rosa-ceremonial/v1/manifest");
      vi.resetModules();
    }
  });
});
