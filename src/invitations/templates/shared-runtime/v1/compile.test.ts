import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import {
  compileInvitationConfigV1,
  type CompileInvitationConfigV1Input,
} from "./compile";

import { resolveCapabilityConfigV1, resolveSemanticRuntimeAssets } from "@/invitations/runtime/compiler/canonical";

vi.mock("server-only", () => ({}));

const projectId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";

function input(): CompileInvitationConfigV1Input {
  return {
    projectId,
    factsRevision: 4,
    correctedAnswers: {
      type: "xv",
      xvDisplayName: "Valentina",
      xvDate: "2027-05-15",
      hasReligiousCeremony: "no",
      receptionVenue: "Casa Loma",
      receptionAddress: "Calle 1 # 2-3",
      receptionTime: "19:00",
      xvTextMode: "have_text",
      xvTextAdjustment: "exact",
      xvWelcome: "Acompáñanos a celebrar.",
    },
    event: {
      name: "Los quince de Valentina",
      slug: "valentina-xv",
      type: "xv",
      timeZone: "America/Bogota",
    },
    brief: {
      definitionId: "brief-v3",
      definitionVersion: 3,
      revision: 2,
      title: "XV de Valentina",
      summary: "Jardín íntimo",
      content: { world: "jardin_encantado", sensations: ["intima", "delicada"] },
    },
    commercialAccess: resolveCommercialAccess({
      projectGrants: ["noviRsvp", "guestManagement"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })),
    }),
    capabilityPayloads: {
      countdown: { target: "event-start" },
      guestPersonalization: { source: "invitation-token" },
    },
    assets: [
      {
        assetId,
        projectId,
        purpose: "invitation",
        usageConsentAt: "2026-09-24T12:00:00.000Z",
        intent: "hero",
        alt: "Retrato de Valentina",
        order: 0,
      },
    ],
    capturedAt: "2026-09-24T14:00:00-05:00",
  };
}

describe("InvitationConfigV1 canonical compiler", () => {
  it("compiles canonical facts, a registered brief, executable capabilities, and semantic assets", () => {
    const result = compileInvitationConfigV1(input());

    expect(result).toMatchObject({
      ok: true,
      data: {
        schemaVersion: 1,
        publicFacts: {
          event: {
            slug: "valentina-xv",
            name: "Los quince de Valentina",
            type: "xv",
            startsAt: "2027-05-15T19:00:00-05:00",
            timeZone: "America/Bogota",
            venue: { name: "Casa Loma", address: "Calle 1 # 2-3" },
          },
        },
        content: {
          hero: {
            title: "Los quince de Valentina",
            protagonist: "Valentina",
            venueLabel: "Casa Loma",
          },
          narrative: { opening: { paragraphs: ["Acompáñanos a celebrar."], attribution: "Valentina" } },
        },
        design: {
          plan: { key: "garden-ceremony", revision: 1 },
          composition: { layoutKey: "garden-editorial", heroFocalPoint: "right" },
        },
        capabilities: {
          countdown: { payload: { target: "event-start" }, fallback: "omit" },
          guestPersonalization: {
            payload: { source: "invitation-token" },
            fallback: "omit",
          },
        },
        assets: [{ assetId, role: "hero", alt: "Retrato de Valentina" }],
      },
    });
    if (!result.ok) throw new Error("expected compilation to succeed");
    expect(Object.values(result.data.provenance.sources).every((source) =>
      typeof source.fingerprint === "string" && source.fingerprint.length === 64
    )).toBe(true);
    expect(JSON.stringify(result.data)).not.toContain("RuntimeFacts");
    expect(JSON.stringify(result.data)).not.toContain("Jardín íntimo");
  });

  it("omits narrative and attribution when approved wording is absent", () => {
    const original = input();
    const result = compileInvitationConfigV1({
      ...original,
      correctedAnswers: { ...original.correctedAnswers, xvTextMode: "need_help", xvWelcome: "" },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("expected compilation to succeed");
    expect(result.data.content).not.toHaveProperty("invitation");
    expect(result.data.content.narrative).toEqual({});
    expect(result.data.content.hero.protagonist).toBe("Valentina");
  });

  it("keeps hosts, brief and capabilities outside authored narrative", () => {
    const original = input();
    const result = compileInvitationConfigV1({
      ...original,
      correctedAnswers: { ...original.correctedAnswers, xvHosts: "Familia Ruiz" },
      brief: { ...original.brief, summary: "Una reflexión inventada" },
      capabilityPayloads: {},
    });
    if (!result.ok) throw new Error("expected compilation to succeed");
    expect(result.data.content.narrative).toEqual({
      opening: { paragraphs: ["Acompáñanos a celebrar."], attribution: "Valentina" },
    });
    expect(result.data.content.hero.hosts).toBe("Familia Ruiz");
    expect(result.data.capabilities).toEqual({});
  });

  it("is deterministic and fingerprints facts, brief, entitlements, and assets independently", () => {
    const base = compileInvitationConfigV1(input());
    const repeated = compileInvitationConfigV1(input());
    expect(repeated).toEqual(base);
    if (!base.ok) throw new Error("expected compilation to succeed");

    const variants = [
      { key: "facts", value: { ...input(), correctedAnswers: { ...input().correctedAnswers, xvHosts: "Familia Ruiz" } } },
      { key: "brief", value: { ...input(), brief: { ...input().brief, summary: "Otra inspiración" } } },
      {
        key: "entitlements",
        value: {
          ...input(),
          commercialAccess: resolveCommercialAccess({ projectGrants: ["noviRsvp"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })), }),
        },
      },
      {
        key: "assets",
        value: {
          ...input(),
          assets: [{ ...input().assets[0], alt: "Retrato editorial de Valentina" }],
        },
      },
    ] as const;

    for (const variant of variants) {
      const compiled = compileInvitationConfigV1(variant.value);
      if (!compiled.ok) throw new Error(`expected ${variant.key} variant to compile`);
      const before = base.data.provenance.sources;
      const after = compiled.data.provenance.sources;
      expect(after[variant.key].fingerprint).not.toBe(before[variant.key].fingerprint);
      for (const stable of ["facts", "brief", "entitlements", "assets"] as const) {
        if (stable !== variant.key) expect(after[stable]).toEqual(before[stable]);
      }
    }
  });

  it("never revives unreachable branch answers", () => {
    const candidate = input();
    candidate.correctedAnswers = {
      ...candidate.correctedAnswers,
      hasReligiousCeremony: "no",
      ceremonyVenue: "Capilla obsoleta",
      ceremonyAddress: "Dirección obsoleta",
      ceremonyTime: "16:00",
    };

    const result = compileInvitationConfigV1(candidate);
    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).not.toContain("obsoleta");
  });

  it("compiles complete named content from present facts and degrades non-Google maps to the address", () => {
    const candidate = input();
    candidate.correctedAnswers = {
      ...candidate.correctedAnswers,
      xvHosts: "Familias Ruiz y Londoño",
      hasReligiousCeremony: "yes",
      ceremonyVenue: "Parroquia San José",
      ceremonyAddress: "Carrera 2",
      ceremonyTime: "17:00",
      ceremonyMapsUrl: "https://maps.google.com/?q=Parroquia+San+Jose",
      receptionMapsUrl: "https://example.com/not-a-map",
      xvDressCode: "formal",
      xvDressCodeNotes: "Vestido largo",
      xvHasReservedColors: "yes",
      xvReservedColors: "white",
      xvReservedColorsOther: "lila",
      xvGifts: "cash_envelopes",
      xvGiftDetails: "Lluvia de sobres",
      xvGuestInstructions: "Solo adultos.",
    };
    candidate.commercialAccess = resolveCommercialAccess({
      projectGrants: [],
    });

    const result = compileInvitationConfigV1(candidate);

    expect(result).toMatchObject({
      ok: true,
      data: {
        content: {
          hero: { hosts: "Familias Ruiz y Londoño" },
          moments: [
            {
              kind: "ceremony",
              venue: {
                name: "Parroquia San José",
                map: { provider: "google-maps", href: "https://maps.google.com/?q=Parroquia+San+Jose" },
              },
            },
            { kind: "reception", venue: { name: "Casa Loma", address: "Calle 1 # 2-3" } },
          ],
          details: {
            dressCode: { code: "formal", notes: "Vestido largo" },
            reservedColors: { tokens: ["white"], other: "lila" },
            gifts: { mode: "cash_envelopes", details: "Lluvia de sobres" },
            note: "Solo adultos.",
          },
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain("example.com/not-a-map");
  });

  it("serializes WhatsApp RSVP only from an entitled, normalized reachable fact", () => {
    const candidate = input();
    candidate.correctedAnswers = {
      ...candidate.correctedAnswers,
      xvRsvpPhone: "+57 300 123 4567",
      xvRsvpDeadline: "2027-05-01",
    };
    candidate.commercialAccess = resolveCommercialAccess({ projectGrants: ["whatsappRsvp"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })), });

    const result = compileInvitationConfigV1(candidate);

    expect(result).toMatchObject({
      ok: true,
      data: {
        capabilities: {
          whatsappRsvp: {
            payload: {
              phone: "573001234567",
              message: "Quiero confirmar mi asistencia a Los quince de Valentina.",
              deadline: "2027-05-01",
            },
            fallback: "omit",
          },
        },
      },
    });
  });

  it("omits WhatsApp RSVP when its reachable contact cannot be normalized", () => {
    const candidate = input();
    candidate.correctedAnswers = {
      ...candidate.correctedAnswers,
      xvRsvpPhone: "teléfono pendiente",
    };
    candidate.commercialAccess = resolveCommercialAccess({ projectGrants: ["whatsappRsvp"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })), });

    const result = compileInvitationConfigV1(candidate);

    expect(result).toMatchObject({ ok: true, data: { capabilities: {} } });
  });

  it("omits absent optional content instead of reviving stale hidden values", () => {
    const candidate = input();
    candidate.correctedAnswers = {
      ...candidate.correctedAnswers,
      hasReligiousCeremony: "no",
      ceremonyVenue: "Capilla antigua",
      ceremonyAddress: "Dirección antigua",
      ceremonyTime: "17:00",
      ceremonyMapsUrl: "https://maps.google.com/?q=Capilla+antigua",
      xvGifts: "undecided",
      xvGiftDetails: "Dato residual",
    };
    candidate.commercialAccess = resolveCommercialAccess({ projectGrants: [], });

    const result = compileInvitationConfigV1(candidate);

    expect(result).toMatchObject({
      ok: true,
      data: { content: { details: {}, footer: null } },
    });
    expect(JSON.stringify(result)).not.toContain("antigua");
    expect(JSON.stringify(result)).not.toContain("Dato residual");
  });

  it("supports explicitly absent optional assets and capability payloads", () => {
    const result = compileInvitationConfigV1({
      ...input(),
      commercialAccess: resolveCommercialAccess({ projectGrants: [], }),
      capabilityPayloads: {},
      assets: [],
    });

    expect(result).toMatchObject({
      ok: true,
      data: { capabilities: {}, assets: [] },
    });
  });

  it("identifies missing required facts and invalid canonical identity", () => {
    const missingMoment = compileInvitationConfigV1({
      ...input(),
      correctedAnswers: { type: "xv", xvDisplayName: "Valentina" },
    });
    expect(missingMoment).toMatchObject({
      ok: false,
      errors: [{ source: "facts", code: "MISSING_REQUIRED_FACT" }],
    });

    const invalidSlug = compileInvitationConfigV1({
      ...input(),
      event: { ...input().event, slug: "../otro-proyecto" },
    });
    expect(invalidSlug).toMatchObject({
      ok: false,
      errors: [{ source: "facts", code: "INVALID_SOURCE" }],
    });
  });

  it("fails with a source-specific error for invalid briefs and invalid semantic assets", () => {
    const invalidBrief = compileInvitationConfigV1({
      ...input(),
      brief: { ...input().brief, definitionVersion: 99 },
    });
    expect(invalidBrief).toMatchObject({ ok: false, errors: [{ source: "brief" }] });

    const crossProject = compileInvitationConfigV1({
      ...input(),
      assets: [{ ...input().assets[0], projectId: "33333333-3333-4333-8333-333333333333" }],
    });
    expect(crossProject).toMatchObject({ ok: false, errors: [{ source: "assets", code: "CROSS_PROJECT_ASSET" }] });

    const noConsent = resolveSemanticRuntimeAssets({
      projectId,
      assets: [{ ...input().assets[0], usageConsentAt: null }],
    });
    expect(noConsent).toMatchObject({ ok: false, errors: [{ source: "assets" }] });

    const inferredMetadata = resolveSemanticRuntimeAssets({
      projectId,
      assets: [{ ...input().assets[0], filename: "hero.jpg" } as never],
    });
    expect(inferredMetadata).toMatchObject({ ok: false, errors: [{ source: "assets" }] });
  });

  it("orders semantic assets by explicit intent order, never by input position", () => {
    const secondAssetId = "44444444-4444-4444-8444-444444444444";
    const assets = [
      { ...input().assets[0], assetId: secondAssetId, intent: "gallery" as const, order: 1 },
      { ...input().assets[0], order: 0 },
    ];
    const forward = resolveSemanticRuntimeAssets({ projectId, assets });
    const reversed = resolveSemanticRuntimeAssets({ projectId, assets: [...assets].reverse() });

    expect(forward).toEqual(reversed);
    expect(forward).toMatchObject({
      ok: true,
      data: {
        references: [
          { assetId, role: "hero" },
          { assetId: secondAssetId, role: "gallery" },
        ],
      },
    });
  });

  it("fails closed for unknown entitlement vocabulary and omits entitled behavior without payload", () => {
    const unknown = compileInvitationConfigV1({
      ...input(),
      commercialAccess: resolveCommercialAccess({ projectGrants: ["arbitrary-capability"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })), }),
    });
    expect(unknown).toMatchObject({ ok: false, errors: [{ source: "entitlements" }] });

    const missingPayload = resolveCapabilityConfigV1({
      commercialAccess: input().commercialAccess,
      payloads: {},
      supportedCapabilities: ["countdown", "guest-personalization", "rsvp-whatsapp"],
    });
    expect(missingPayload).toEqual({ ok: true, data: {} });
  });

  it("has no dependency on legacy template schemas, defaults, or asset heuristics", () => {
    const compilerSource = readFileSync(new URL("./compile.ts", import.meta.url), "utf8");
    const factsSource = readFileSync(new URL("../../../runtime/runtimeFacts.ts", import.meta.url), "utf8");

    for (const source of [compilerSource, factsSource]) {
      expect(source).not.toContain("@/invitations/legacy/templates/");
      expect(source).not.toContain("InvitationConfigSchema");
      expect(source).not.toContain("@/lib/validation/invitation");
      expect(source).not.toContain("invitation_config.");
    }
    expect(compilerSource).not.toMatch(/filename|index\s*===\s*0/);
  });
});
