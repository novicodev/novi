import { describe, expect, it } from "vitest";
import { resolveProductionRecipe, defaultXvRomanticoSettings, defaultRosaSettings, PrivateProductionSettingsSchema } from "./productionSettings";

describe("confirmed production recipes", () => {
  it("keeps historical Shared projects on their existing adapter", () => {
    expect(resolveProductionRecipe(null, null)).toEqual({ status: "shared" });
  });
  it("requires explicit operator confirmation rather than assigning defaults", () => {
    expect(resolveProductionRecipe("rosa-ceremonial", null).status).toBe("confirmation-required");
  });
  it("pins the persisted release and presets", () => {
    const settings = { ...defaultRosaSettings(), revision: 8, palette: "marfil-ciruela" as const };
    expect(resolveProductionRecipe("rosa-ceremonial", settings)).toEqual({ status: "ready", settings });
  });
  it.each(["vino-editorial", "constructor", "rosa-ceremonial-v2"])("does not fall back for %s", (id) => {
    expect(resolveProductionRecipe(id, null).status).toBe("pending");
    expect(resolveProductionRecipe(id, defaultRosaSettings()).status).toBe("pending");
  });
  it("rejects unknown revisions, variants and free visual values", () => {
    for (const patch of [{ release: { implementationKey: "rosa-ceremonial", version: 2 } }, { variant: "retrato-suave" }, { palette: "#ffffff" }, { revision: 0 }, { css: "body{}" }, { heroAssetId: "https://example.com" }]) {
      expect(PrivateProductionSettingsSchema.safeParse({ ...defaultRosaSettings(), ...patch }).success).toBe(false);
      expect(resolveProductionRecipe("rosa-ceremonial", { ...defaultRosaSettings(), ...patch }).status).toBe("invalid");
    }
  });
  it("confirms the second exact recipe and rejects cross-family settings", () => {
    const settings = defaultXvRomanticoSettings();
    expect(resolveProductionRecipe("xv-romantico", null)).toEqual({ status: "confirmation-required", settings });
    expect(resolveProductionRecipe("xv-romantico", settings)).toEqual({ status: "ready", settings });
    expect(resolveProductionRecipe("xv-romantico", defaultRosaSettings()).status).toBe("invalid");
    expect(resolveProductionRecipe("rosa-ceremonial", settings).status).toBe("invalid");
  });
  it("never treats draft settings on an unselected project as authority", () => {
    expect(resolveProductionRecipe(null, defaultRosaSettings()).status).toBe("invalid");
  });
});


describe("Countdown selections per release", () => {
  it.each([defaultRosaSettings, defaultXvRomanticoSettings])("accepts only the closed Countdown choice without rewriting historical settings", (defaults) => {
    const historical = defaults();
    expect(PrivateProductionSettingsSchema.parse(historical)).toEqual(historical);
    for (const countdownVariant of ["classic", "editorial"]) {
      expect(PrivateProductionSettingsSchema.parse({ ...historical, countdownVariant })).toMatchObject({ countdownVariant });
    }
    for (const countdownVariant of [null, "unknown", {}, 1]) {
      expect(PrivateProductionSettingsSchema.safeParse({ ...historical, countdownVariant }).success).toBe(false);
    }
  });
});
