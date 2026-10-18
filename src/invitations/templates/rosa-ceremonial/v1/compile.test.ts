import { describe, expect, it, vi } from "vitest";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileRosa } from "./compile";
import { rosaFixtureInput } from "./fixtures";
import { RosaDraftSchema } from "./schema";
vi.mock("server-only", () => ({}));

describe("Rosa canonical compilation", () => {
  it.each([false, true])("compiles representative sources with reduced=%s", (reduced) => {
    const result = compileRosa(rosaFixtureInput(reduced));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(RosaDraftSchema.safeParse(result.data).success).toBe(true);
    expect(result.data.content.moments).toHaveLength(reduced ? 1 : 2);
    expect(result.data.design.sequence).toBe(reduced ? "compact" : "ceremonial");
    if (reduced) {
      expect(result.data.content.hero.hosts).toBeUndefined();
      expect(result.data.content.narrative).toEqual({});
      expect(result.data.content.details.gifts).toBeUndefined();
    }
    expect(compileRosa(rosaFixtureInput(reduced))).toEqual(result);
  });
  it("intersects payloads and entitlements without advertising unsupported addons", () => {
    const source = rosaFixtureInput();
    const result = compileRosa({ ...source, commercialAccess: resolveCommercialAccess({ projectGrants: ["noviRsvp", "music", "gallery"].map((entitlement) => ({ entitlement, source: "manual-grant" })) }), capabilityPayloads: {} });
    if (!result.ok) throw new Error("fixture");
    expect(result.data.capabilities).toEqual({});
    const invalidPhone = compileRosa({ ...source, correctedAnswers: { ...source.correctedAnswers, xvRsvpPhone: "not a phone" } });
    if (!invalidPhone.ok) throw new Error("fixture");
    expect(invalidPhone.data.capabilities.whatsappRsvp).toBeUndefined();
  });
  it("rejects foreign event verticals, arbitrary fonts, unsupported capabilities and moments", () => {
    const source = rosaFixtureInput();
    const result = compileRosa(source);
    if (!result.ok) throw new Error("fixture");
    const value = result.data;
    for (const candidate of [
      { ...value, design: { ...value.design, typography: "arbitrary" } },
      { ...value, publicFacts: { event: { ...value.publicFacts.event, type: "wedding" } } },
      { ...value, capabilities: { ...value.capabilities, music: {} } },
      { ...value, content: { ...value.content, moments: [...value.content.moments, value.content.moments[0]] } },
      { ...value, design: { ...value.design, sequence: "compact" } },
    ]) expect(RosaDraftSchema.safeParse(candidate).success).toBe(false);
  });
  it("rejects unsupported settings and forged shared design fields", () => {
    const source = rosaFixtureInput();
    expect(compileRosa({ ...source, settings: { ...source.settings, palette: "arbitrary" } as never }).ok).toBe(false);
    const result = compileRosa(source);
    if (!result.ok) throw new Error("fixture");
    expect(RosaDraftSchema.safeParse({ ...result.data, design: { ...result.data.design, composition: {} } }).success).toBe(false);
    expect(RosaDraftSchema.safeParse({ ...result.data, release: { implementationKey: "shared-runtime", version: 1 } }).success).toBe(false);
  });
  it("rejects foreign, unconsented and unsupported media", () => {
    const source = rosaFixtureInput();
    const asset = { assetId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", projectId: source.projectId, purpose: "invitation" as const, usageConsentAt: source.capturedAt, intent: "hero" as const, alt: "Arte sintético autorizado", order: 0 };
    expect(compileRosa({ ...source, assets: [asset] }).ok).toBe(true);
    expect(compileRosa({ ...source, assets: [{ ...asset, projectId: rosaFixtureInput(true).projectId }] }).ok).toBe(false);
    expect(compileRosa({ ...source, assets: [{ ...asset, usageConsentAt: null }] }).ok).toBe(false);
    expect(compileRosa({ ...source, assets: [{ ...asset, intent: "gallery" }] }).ok).toBe(false);
  });
  it("keeps unsupported capabilities absent and settings revision fingerprinted", () => {
    const source = rosaFixtureInput();
    const result = compileRosa(source);
    const updated = compileRosa({ ...source, settings: { ...source.settings, revision: 2 } });
    if (!result.ok || !updated.ok) throw new Error("fixtures");
    expect(result.data.capabilities).toMatchObject({ countdown: { payload: { target: "event-start" }, fallback: "omit" }, whatsappRsvp: { payload: { phone: "573000000000" } } });
    expect(result.data.capabilities).not.toHaveProperty("music");
    expect(result.data.capabilities).not.toHaveProperty("noviRsvp");
    expect(updated.data.provenance.sources.settings.fingerprint).not.toBe(result.data.provenance.sources.settings.fingerprint);
  });
});
