import { describe, expect, it, vi } from "vitest";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileLuz } from "./compile";
import { luzDeGraciaFixtureInput } from "./fixtures";
import { LuzDraftSchema } from "./schema";
vi.mock("server-only", () => ({}));

describe("Luz de Gracia canonical compilation", () => {
  it.each([false, true])("compiles representative sources with reduced=%s", (reduced) => {
    const result = compileLuz(luzDeGraciaFixtureInput(reduced));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    expect(LuzDraftSchema.safeParse(result.data).success).toBe(true);
    expect(result.data.content.moments).toHaveLength(reduced ? 1 : 2);
    expect(result.data.design.sequence).toBe(reduced ? "compact" : "ceremonial");
    expect(result.data.publicFacts.event.type).toBe("first-communion");
    expect(result.data.capabilities).toMatchObject({
      countdown: { payload: { target: "event-start" }, fallback: "omit" },
    });
    if (reduced) {
      expect(result.data.content.hero.hosts).toBeUndefined();
      expect(result.data.content.narrative).toEqual({});
      expect(result.data.content.details).toEqual({});
      expect(result.data.assets).toEqual([]);
    }
    expect(compileLuz(luzDeGraciaFixtureInput(reduced))).toEqual(result);
  });

  it("derives the ceremony as the public start with explicit demo maps and no RSVP recipient", () => {
    const result = compileLuz(luzDeGraciaFixtureInput());
    if (!result.ok) throw new Error("fixture");
    expect(result.data.publicFacts.event.startsAt).toBe("2027-05-23T10:00:00-05:00");
    expect(result.data.publicFacts.event.venue.name).toBe("Capilla de la Luz (lugar ficticio)");
    expect(result.data.content.moments[1].venue.name).toBe("Salón Los Olivos (lugar ficticio)");
    expect(result.data.capabilities.whatsappRsvp).toBeUndefined();
    expect(result.data.content.moments.every((moment) => moment.venue.map !== undefined)).toBe(true);
  });

  it("supports reception alone and rejects an empty day", () => {
    const source = luzDeGraciaFixtureInput();
    const result = compileLuz({ ...source, facts: { ...source.facts, ceremony: undefined } });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.content.moments.map((item) => item.kind)).toEqual(["reception"]);
      expect(result.data.design.sequence).toBe("compact");
    }
    expect(compileLuz({ ...source, facts: { ...source.facts, ceremony: undefined, reception: undefined } }).ok).toBe(false);
  });

  it.each([
    ["2027-05-23", "09:00", false],
    ["2027-05-22", "23:00", false],
    ["2027-05-24", "08:00", true],
    ["2027-05-23", "10:00", true],
  ])("validates reception sequence %s %s", (date, time, valid) => {
    const source = luzDeGraciaFixtureInput();
    const result = compileLuz({ ...source, facts: { ...source.facts, reception: { ...source.facts.reception!, date, time } } });
    expect(result.ok).toBe(valid);
    if (!result.ok) expect(result.errors).toContainEqual({ source: "facts", code: "INVALID_SOURCE", message: "Reception cannot begin before the ceremony.", path: ["facts", "reception"] });
    else expect(result.data.publicFacts.event.startsAt).toBe("2027-05-23T10:00:00-05:00");
  });

  it("intersects payloads and entitlements without advertising unsupported addons", () => {
    const source = luzDeGraciaFixtureInput();
    const result = compileLuz({
      ...source,
      commercialAccess: resolveCommercialAccess({
        projectGrants: ["music", "gallery", "noviRsvp", "guestManagement"].map((entitlement) => ({
          entitlement,
          source: "manual-grant" as const,
        })),
      }),
      capabilityPayloads: {},
    });
    if (!result.ok) throw new Error("fixture");
    expect(result.data.capabilities).toEqual({
      noviRsvp: { payload: { version: 1, source: "invitation-token", greeting: true }, fallback: "generic" },
    });
    expect(result.data.capabilities).not.toHaveProperty("music");
    expect(result.data.capabilities).not.toHaveProperty("countdown");
  });

  it("rejects foreign event verticals, extra moments, missing ceremony and unsupported settings", () => {
    const source = luzDeGraciaFixtureInput();
    const result = compileLuz(source);
    if (!result.ok) throw new Error("fixture");
    const value = result.data;
    for (const candidate of [
      { ...value, publicFacts: { event: { ...value.publicFacts.event, type: "xv" } } },
      { ...value, content: { ...value.content, moments: [...value.content.moments, value.content.moments[0]] } },
      { ...value, content: { ...value.content, moments: [value.content.moments[1]] } },
      { ...value, design: { ...value.design, sequence: "compact" } },
    ]) {
      expect(LuzDraftSchema.safeParse(candidate).success).toBe(false);
    }
    expect(compileLuz({ ...source, settings: { ...source.settings, palette: "arbitrary" } } as never).ok).toBe(false);
    expect(compileLuz({ ...source, event: { ...source.event, type: "xv" } } as never).ok).toBe(false);
    expect(compileLuz({ ...source, facts: { ...source.facts, ceremony: { ...source.facts.ceremony!, time: "25:00" } } }).ok).toBe(false);
  });

  it("fails closed on media and arbitrary design fields", () => {
    const result = compileLuz(luzDeGraciaFixtureInput());
    if (!result.ok) throw new Error("fixture");
    const value = result.data;
    expect(LuzDraftSchema.safeParse({ ...value, assets: [{ path: "runtime/secret.jpg", role: "hero", alt: "test" }] }).success).toBe(false);
    expect(LuzDraftSchema.safeParse({ ...value, design: { ...value.design, composition: {} } }).success).toBe(false);
    expect(LuzDraftSchema.safeParse({ ...value, release: { implementationKey: "shared-runtime", version: 1 } }).success).toBe(false);
  });

  it("fingerprints settings revisions and keeps visual config separate from facts", () => {
    const source = luzDeGraciaFixtureInput();
    const first = compileLuz(source);
    const second = compileLuz({ ...source, settings: { ...source.settings, revision: 2 } });
    if (!first.ok || !second.ok) throw new Error("fixtures");
    expect(first.data.provenance.sources.settings.fingerprint).not.toBe(second.data.provenance.sources.settings.fingerprint);
    expect(first.data.provenance.sources.settings.revision).toBe(1);
    expect(second.data.provenance.sources.settings.revision).toBe(2);
    expect(first.data.publicFacts).toEqual(second.data.publicFacts);
  });
});

it("executes WhatsApp only from an authorized factual recipient", () => {
  const source = luzDeGraciaFixtureInput();
  const result = compileLuz({ ...source, facts: { ...source.facts, rsvpPhone: "+57 300 123 4567" } });
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.data.capabilities.whatsappRsvp?.payload.phone).toBe("573001234567");
});
