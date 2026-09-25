import { describe, expect, it } from "vitest";
import {
  PublishedInvitationDataSchema,
  SharedRuntimeDraftDocumentSchema,
} from "./schema";
import type { SharedRuntimeDocument } from "./types";

function buildSharedRuntimeData(): SharedRuntimeDocument {
  return {
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "event-form-answers",
      sourceRevision: 3,
      capturedAt: "2026-09-17T12:00:00-05:00",
      sources: { facts: { fingerprint: "a".repeat(64) }, brief: { revision: 2, fingerprint: "b".repeat(64) }, assets: { count: 0, fingerprint: "c".repeat(64) } },
    },
    facts: {
      event: {
        slug: "ana-xv",
        name: "XV de Ana",
        type: "xv",
        startsAt: "2026-10-03T19:00:00-05:00",
        timeZone: "America/Bogota",
        venue: { name: "La Mansión", address: "Santa Elena" },
      },
    },
    content: {
      hero: { title: "XV", protagonist: "Ana" },
      invitation: { paragraphs: [] },
      details: [],
    },
    capabilities: ["countdown"],
    designPreferences: { mood: "celebratory", density: "airy", motion: "subtle" },
    resolvedDesignPlan: { key: "celebration-portrait", revision: 1 },
    layoutKey: "portrait-ceremony",
    variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
    themeTokens: { colorPalette: "ivory-gold", typography: "serif-sans" },
    assets: [],
  };
}

describe("published runtime document", () => {
  it("accepts a minimum shared-runtime@1 document", () => {
    expect(PublishedInvitationDataSchema.parse(buildSharedRuntimeData())).toMatchObject({
      schemaVersion: 1,
      release: { implementationKey: "shared-runtime", version: 1 },
    });
  });

  it("keeps source asset IDs only in the private shared draft", () => {
    const document = buildSharedRuntimeData();
    document.facts.event.venue = {
      ...document.facts.event.venue,
      mapProvider: "google-maps",
      placeId: "ChIJ123",
    };
    document.content.hero = { ...document.content.hero, eyebrow: "Una noche especial", venueLabel: "Santa Elena" };
    document.content.invitation = { heading: "Acompáñame", paragraphs: ["Será una noche inolvidable."], signature: "Ana" };
    document.content.details = [{ kind: "dress-code", title: "Vestuario", body: "Formal" }];
    document.content.footer = { hashtag: "#AnaXV", message: "Con cariño" };
    document.assets = [{ assetId: "550e8400-e29b-41d4-a716-446655440000", role: "hero", alt: "Ana" }];

    expect(SharedRuntimeDraftDocumentSchema.parse(document)).toMatchObject(document);
    expect(PublishedInvitationDataSchema.safeParse(document).success).toBe(false);

    const published = {
      ...document,
      assets: [{ path: "runtime/550e8400-e29b-41d4-a716-446655440000/660e8400-e29b-41d4-a716-446655440000.jpg", role: "hero", alt: "Ana" }],
    };
    expect(PublishedInvitationDataSchema.parse(published)).toMatchObject(published);
  });

  it("rejects unknown layouts, variants and tokens", () => {
    const unknownLayout = { ...buildSharedRuntimeData(), layoutKey: "freeform" };
    const unknownVariant = { ...buildSharedRuntimeData(), variants: { hero: "freeform", details: "stacked-cards", rsvp: "inline" } };
    const unknownTokens = { ...buildSharedRuntimeData(), themeTokens: { colorPalette: "#ff00ff", typography: "serif-sans" } };

    expect(PublishedInvitationDataSchema.safeParse(unknownLayout).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(unknownVariant).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(unknownTokens).success).toBe(false);
  });

  it("rejects unknown fonts and inaccessible theme overrides", () => {
    const unknownTypography = {
      ...buildSharedRuntimeData(),
      themeTokens: { colorPalette: "ivory-gold", typography: "comic-sans" },
    };
    const unknownOverride = {
      ...buildSharedRuntimeData(),
      themeTokens: {
        colorPalette: "ivory-gold",
        typography: "serif-sans",
        overrides: { fontFamily: "Comic Sans" },
      },
    };
    const inaccessibleOverride = {
      ...buildSharedRuntimeData(),
      themeTokens: {
        colorPalette: "ivory-gold",
        typography: "serif-sans",
        overrides: { text: "#ffffff" },
      },
    };

    expect(PublishedInvitationDataSchema.safeParse(unknownTypography).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(unknownOverride).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(inaccessibleOverride).success).toBe(false);
  });

  it("rejects a plan and variant tuple outside the closed layout catalog", () => {
    const portraitWithGardenVariants = {
      ...buildSharedRuntimeData(),
      variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" } as const,
    };
    const portraitWithGardenPlan = {
      ...buildSharedRuntimeData(),
      resolvedDesignPlan: { key: "garden-ceremony", revision: 1 } as const,
    };

    expect(PublishedInvitationDataSchema.safeParse(portraitWithGardenVariants).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(portraitWithGardenPlan).success).toBe(false);
  });

  it("rejects persisted capabilities whose v1 payload contract is unavailable", () => {
    for (const capability of ["music", "venue-map"] as const) {
      expect(SharedRuntimeDraftDocumentSchema.safeParse({
        ...buildSharedRuntimeData(),
        capabilities: [capability],
      }).success).toBe(false);
    }
  });

  it("requires a normalized WhatsApp payload exactly when RSVP is enabled", () => {
    const enabled = {
      ...buildSharedRuntimeData(),
      capabilities: ["rsvp-whatsapp"] as const,
      rsvp: {
        channel: "whatsapp" as const,
        phone: "573154383873",
        message: "Quiero confirmar mi asistencia a XV de Ana.",
        deadline: "2026-10-01",
      },
    };
    expect(SharedRuntimeDraftDocumentSchema.safeParse(enabled).success).toBe(true);
    expect(SharedRuntimeDraftDocumentSchema.safeParse({
      ...enabled,
      rsvp: { ...enabled.rsvp, phone: "https://example.test" },
    }).success).toBe(false);
    expect(SharedRuntimeDraftDocumentSchema.safeParse({
      ...buildSharedRuntimeData(),
      capabilities: ["rsvp-whatsapp"],
    }).success).toBe(false);
    expect(SharedRuntimeDraftDocumentSchema.safeParse({
      ...buildSharedRuntimeData(),
      rsvp: enabled.rsvp,
    }).success).toBe(false);
  });

  it("rejects arbitrary composition, private references, URLs and editor state", () => {
    const withSections = { ...buildSharedRuntimeData(), sections: ["hero", "footer"] };
    const withMarkup = { ...buildSharedRuntimeData(), content: { ...buildSharedRuntimeData().content, jsx: "<Hero />" } };
    const withUrlAsset = { ...buildSharedRuntimeData(), assets: [{ assetId: "550e8400-e29b-41d4-a716-446655440000", role: "hero", alt: "Ana", src: "https://signed.example/image" }] };
    const withPrivatePath = { ...buildSharedRuntimeData(), assets: [{ path: "projects/private-source.jpg", role: "hero", alt: "Ana" }] };
    const withEditor = { ...buildSharedRuntimeData(), editor: { selectedBlock: "hero" } };

    expect(PublishedInvitationDataSchema.safeParse(withSections).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(withMarkup).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(withUrlAsset).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(withPrivatePath).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(withEditor).success).toBe(false);
  });

  it("discriminates schema version and release", () => {
    const wrongSharedRelease = { ...buildSharedRuntimeData(), release: { implementationKey: "catalina-xv", version: 1 } };
    const wrongSchemaVersion = { ...buildSharedRuntimeData(), schemaVersion: 2 };

    expect(PublishedInvitationDataSchema.safeParse(wrongSharedRelease).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(wrongSchemaVersion).success).toBe(false);
  });
});
