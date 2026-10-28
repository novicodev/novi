import { describe, expect, it, vi } from "vitest";
import { compileRosa } from "./compile";
import { rosaFixtureInput } from "./fixtures";
import { projectRosa } from "./project";
import { RosaPublishedSchema } from "./schema";
vi.mock("server-only", () => ({}));

describe("rosa-ceremonial Countdown publication contract", () => {
  it("keeps historical documents unchanged and projects classic", () => {
    const result = compileRosa(rosaFixtureInput());
    if (!result.ok) throw new Error("fixture");
    expect(result.data.design).not.toHaveProperty("countdownVariant");
    expect(RosaPublishedSchema.parse({ ...result.data, assets: [] })).toEqual({ ...result.data, assets: [] });
    expect(projectRosa({ config: result.data, assets: [] }).presentation.countdown).toBe("classic");
  });
  it("carries an explicit choice to the artifact, fingerprint and projection without changing Hero", () => {
    const source = rosaFixtureInput();
    const classic = compileRosa(source);
    const editorial = compileRosa({ ...source, settings: { ...source.settings, countdownVariant: "editorial" } });
    if (!classic.ok || !editorial.ok) throw new Error("fixture");
    expect(editorial.data.design.countdownVariant).toBe("editorial");
    expect(editorial.data.provenance.sources.settings.fingerprint).not.toBe(classic.data.provenance.sources.settings.fingerprint);
    const a = projectRosa({ config: classic.data, assets: [] });
    const b = projectRosa({ config: editorial.data, assets: [] });
    expect(b.presentation.countdown).toBe("editorial");
    expect(b.presentation.hero).toBe(a.presentation.hero);
    expect(projectRosa({ config: classic.data, assets: [] }).presentation.countdown).toBe("classic");
    expect(RosaPublishedSchema.parse({ ...editorial.data, assets: [] }).design.countdownVariant).toBe("editorial");
  });
  it("rejects forged Countdown choices in settings and published documents", () => {
    const source = rosaFixtureInput();
    expect(compileRosa({ ...source, settings: { ...source.settings, countdownVariant: "unknown" } as never }).ok).toBe(false);
    const result = compileRosa(source);
    if (!result.ok) throw new Error("fixture");
    expect(RosaPublishedSchema.safeParse({ ...result.data, assets: [], design: { ...result.data.design, countdownVariant: "unknown" } }).success).toBe(false);
  });
});
