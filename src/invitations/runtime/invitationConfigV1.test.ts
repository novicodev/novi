import { describe, expect, it } from "vitest";
import {
  InvitationConfigV1DraftSchema,
  InvitationConfigV1PublishedSchema,
} from "./invitationConfigV1";

function buildConfig() {
  return {
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "approved-runtime-brief",
      sourceRevision: 3,
      capturedAt: "2026-09-24T12:00:00-05:00",
      sources: {
        facts: { fingerprint: "a".repeat(64) },
        brief: { revision: 3, fingerprint: "b".repeat(64) },
        entitlements: { fingerprint: "c".repeat(64) },
        assets: { count: 1, fingerprint: "d".repeat(64) },
      },
    },
    publicFacts: {
      event: {
        slug: "valentina-xv",
        name: "Los quince de Valentina",
        type: "xv",
        startsAt: "2026-12-05T19:00:00-05:00",
        timeZone: "America/Bogota",
        venue: { name: "Casa Loma", address: "Calle 1 # 2-3" },
      },
    },
    content: {
      hero: { title: "Valentina", protagonist: "Valentina", venueLabel: "Casa Loma" },
      narrative: { opening: { paragraphs: ["Acompáñanos a celebrar."] } },
      moments: [{
        kind: "event",
        date: "2026-12-05",
        time: "19:00",
        venue: { name: "Casa Loma", address: "Calle 1 # 2-3" },
      }],
      details: {
        dressCode: { code: "formal" },
        reservedColors: { tokens: ["white"], other: "lila" },
        gifts: { mode: "cash_envelopes", details: "Lluvia de sobres" },
      },
      footer: { message: "Te esperamos", hashtag: "#ValentinaXV" },
    },
    design: {
      plan: { key: "celebration-portrait", revision: 1 },
      composition: {
        layoutKey: "portrait-ceremony",
        variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
        heroFocalPoint: "center",
      },
      theme: { colorPalette: "ivory-gold", typography: "serif-sans" },
      decorations: [
        { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
        { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
      ],
    },
    capabilities: {
      countdown: { payload: { target: "event-start" }, fallback: "omit" },
      guestPersonalization: { payload: { source: "invitation-token" }, fallback: "omit" },
    },
  };
}

describe("InvitationConfigV1 schemas", () => {
  it("rejects the former invitation slot rather than silently migrating a saved draft", () => {
    const config = buildConfig();
    expect(InvitationConfigV1DraftSchema.safeParse({
      ...config,
      content: { ...config.content, invitation: { paragraphs: [], signature: "Valentina" } },
      assets: [],
    }).success).toBe(false);
  });

  it("accepts a complete private draft with authorized asset IDs", () => {
    const draft = {
      ...buildConfig(),
      assets: [{ assetId: "11111111-1111-4111-8111-111111111111", role: "hero", alt: "Valentina" }],
    };

    expect(InvitationConfigV1DraftSchema.parse(draft)).toMatchObject(draft);
  });

  it("accepts a public snapshot only after asset IDs become opaque runtime paths", () => {
    const published = {
      ...buildConfig(),
      assets: [{ path: "runtime/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg", role: "hero", alt: "Valentina" }],
    };

    expect(InvitationConfigV1PublishedSchema.parse(published)).toMatchObject(published);
    expect(InvitationConfigV1DraftSchema.safeParse(published).success).toBe(false);
  });

  it("rejects source paths, arbitrary URLs, and private asset IDs in a public snapshot", () => {
    const published = {
      ...buildConfig(),
      assets: [{ path: "project-assets/valentina/hero.jpg", role: "hero", alt: "Valentina" }],
    };
    const withUrl = {
      ...buildConfig(),
      assets: [{ path: "https://storage.example/hero.jpg", role: "hero", alt: "Valentina" }],
    };

    expect(InvitationConfigV1PublishedSchema.safeParse(published).success).toBe(false);
    expect(InvitationConfigV1PublishedSchema.safeParse(withUrl).success).toBe(false);
  });

  it("allows only Google Maps links, short ones included, in named venue slots", () => {
    const accepted = {
      ...buildConfig(),
      content: {
        ...buildConfig().content,
        moments: [{
          ...buildConfig().content.moments[0],
          venue: {
            ...buildConfig().content.moments[0].venue,
            map: { provider: "google-maps", href: "https://maps.google.com/?q=Casa+Loma" },
          },
        }],
      },
      assets: [],
    };
    const arbitrary = {
      ...accepted,
      content: {
        ...accepted.content,
        moments: [{
          ...accepted.content.moments[0],
          venue: {
            ...accepted.content.moments[0].venue,
            map: { provider: "google-maps", href: "https://example.com/venue" },
          },
        }],
      },
    };

    expect(InvitationConfigV1DraftSchema.safeParse(accepted).success).toBe(true);
    expect(InvitationConfigV1DraftSchema.safeParse(JSON.parse(JSON.stringify(accepted).replace("https://maps.google.com/?q=Casa+Loma", "https://maps.app.goo.gl/AbC123"))).success).toBe(true);
    expect(InvitationConfigV1DraftSchema.safeParse(arbitrary).success).toBe(false);
  });

  it("rejects hybrid documents and fields that cross content, design, and capability domains", () => {
    const hybrid = {
      ...buildConfig(),
      facts: buildConfig().publicFacts,
      layoutKey: "portrait-ceremony",
      capabilities: ["countdown"],
      assets: [],
    };
    const contentWithDesign = {
      ...buildConfig(),
      content: { ...buildConfig().content, layoutKey: "portrait-ceremony" },
      assets: [],
    };

    expect(InvitationConfigV1DraftSchema.safeParse(hybrid).success).toBe(false);
    expect(InvitationConfigV1DraftSchema.safeParse(contentWithDesign).success).toBe(false);
  });

  it("keeps the transitional physical shared-runtime document outside this contract", () => {
    const transitionalDocument = {
      ...buildConfig(),
      facts: buildConfig().publicFacts,
      designPreferences: { mood: "celebratory", density: "airy", motion: "subtle" },
      resolvedDesignPlan: { key: "celebration-portrait", revision: 1 },
      layoutKey: "portrait-ceremony",
      themeTokens: { colorPalette: "ivory-gold", typography: "serif-sans" },
      capabilities: ["countdown"],
      assets: [],
    };

    expect(InvitationConfigV1DraftSchema.safeParse(transitionalDocument).success).toBe(false);
  });

  it("rejects unknown capability vocabulary and an enabled capability without its typed payload", () => {
    const unknownCapability = {
      ...buildConfig(),
      capabilities: { music: { payload: { source: "track" }, fallback: "omit" } },
      assets: [],
    };
    const invalidPayload = {
      ...buildConfig(),
      capabilities: {
        countdown: { payload: { target: "custom-date" }, fallback: "omit" },
      },
      assets: [],
    };

    expect(InvitationConfigV1DraftSchema.safeParse(unknownCapability).success).toBe(false);
    expect(InvitationConfigV1DraftSchema.safeParse(invalidPayload).success).toBe(false);
  });

  it("rejects a design tuple outside the closed release catalog", () => {
    const config = {
      ...buildConfig(),
      design: {
        ...buildConfig().design,
        composition: {
          layoutKey: "garden-editorial",
          variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
          heroFocalPoint: "center",
        },
      },
      assets: [],
    };

    expect(InvitationConfigV1DraftSchema.safeParse(config).success).toBe(false);
  });

  it("allows only cataloged semantic focal points for a choreography", () => {
    const compatible = {
      ...buildConfig(),
      design: {
        ...buildConfig().design,
        composition: {
          layoutKey: "night-editorial",
          variants: { hero: "editorial-overlay", details: "statement", rsvp: "cta" },
          heroFocalPoint: "left",
        },
        plan: { key: "night-ceremony", revision: 1 },
        decorations: buildConfig().design.decorations.filter((item) => item.placement !== "hero-corners"),
      },
      assets: [],
    };
    const incompatible = {
      ...compatible,
      design: { ...compatible.design, composition: { ...compatible.design.composition, heroFocalPoint: "right" } },
    };

    expect(InvitationConfigV1DraftSchema.safeParse(compatible).success).toBe(true);
    expect(InvitationConfigV1DraftSchema.safeParse(incompatible).success).toBe(false);
    expect(InvitationConfigV1DraftSchema.safeParse({
      ...compatible,
      design: { ...compatible.design, decorations: buildConfig().design.decorations },
    }).success).toBe(false);
  });

  it("accepts only catalog keys at compatible semantic placements", () => {
    const incompatiblePlacement = {
      ...buildConfig(),
      design: {
        ...buildConfig().design,
        decorations: [{ assetKey: "gardenia-corners-v1", placement: "background-texture" }],
      },
      assets: [],
    };
    const duplicatePlacement = {
      ...buildConfig(),
      design: {
        ...buildConfig().design,
        decorations: [
          { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
          { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
        ],
      },
      assets: [],
    };
    const unknownAsset = {
      ...buildConfig(),
      design: {
        ...buildConfig().design,
        decorations: [{ assetKey: "client-upload", placement: "hero-corners" }],
      },
      assets: [],
    };

    expect(InvitationConfigV1DraftSchema.safeParse(incompatiblePlacement).success).toBe(false);
    expect(InvitationConfigV1DraftSchema.safeParse(duplicatePlacement).success).toBe(false);
    expect(InvitationConfigV1DraftSchema.safeParse(unknownAsset).success).toBe(false);
  });
});
