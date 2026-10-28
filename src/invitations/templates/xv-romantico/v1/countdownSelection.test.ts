import { describe, expect, it, vi } from "vitest";
import { compileXvRomantico } from "./compile";
import { xvRomanticoFixtureInput } from "./fixtures";
import { projectXvRomantico } from "./project";
import { XvRomanticoPublishedSchema } from "./schema";
vi.mock("server-only", () => ({}));

describe("xv-romantico Countdown publication contract", () => {
  it("keeps historical documents unchanged and projects classic", () => {
    const result = compileXvRomantico(xvRomanticoFixtureInput());
    if (!result.ok) throw new Error("fixture");
    expect(result.data.design).not.toHaveProperty("countdownVariant");
    expect(XvRomanticoPublishedSchema.parse({ ...result.data, assets: [] })).toEqual({ ...result.data, assets: [] });
    expect(projectXvRomantico({ config: result.data, assets: [] }).presentation.countdown).toBe("classic");
  });
  it("carries an explicit choice to the artifact, fingerprint and projection without changing Hero", () => {
    const source = xvRomanticoFixtureInput();
    const classic = compileXvRomantico(source);
    const editorial = compileXvRomantico({ ...source, settings: { ...source.settings, countdownVariant: "editorial" } });
    if (!classic.ok || !editorial.ok) throw new Error("fixture");
    expect(editorial.data.design.countdownVariant).toBe("editorial");
    expect(editorial.data.provenance.sources.settings.fingerprint).not.toBe(classic.data.provenance.sources.settings.fingerprint);
    const a = projectXvRomantico({ config: classic.data, assets: [] });
    const b = projectXvRomantico({ config: editorial.data, assets: [] });
    expect(b.presentation.countdown).toBe("editorial");
    expect(b.presentation.hero).toBe(a.presentation.hero);
    expect(projectXvRomantico({ config: classic.data, assets: [] }).presentation.countdown).toBe("classic");
    expect(XvRomanticoPublishedSchema.parse({ ...editorial.data, assets: [] }).design.countdownVariant).toBe("editorial");
  });
  it("rejects forged Countdown choices in settings and published documents", () => {
    const source = xvRomanticoFixtureInput();
    expect(compileXvRomantico({ ...source, settings: { ...source.settings, countdownVariant: "unknown" } as never }).ok).toBe(false);
    const result = compileXvRomantico(source);
    if (!result.ok) throw new Error("fixture");
    expect(XvRomanticoPublishedSchema.safeParse({ ...result.data, assets: [], design: { ...result.data.design, countdownVariant: "unknown" } }).success).toBe(false);
  });
});
