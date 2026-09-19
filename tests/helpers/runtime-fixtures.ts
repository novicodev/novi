import type { SharedRuntimePublishedDocument } from "../../src/invitations/runtime/types";

export function buildSharedRuntimeData(
  slug = "shared-runtime",
): SharedRuntimePublishedDocument {
  return {
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "approved-runtime-brief",
      sourceRevision: 1,
      capturedAt: "2026-09-18T12:00:00-05:00",
      sources: { facts: { fingerprint: "a".repeat(64) }, brief: { revision: 0, fingerprint: "b".repeat(64) }, assets: { count: 0, fingerprint: "c".repeat(64) } },
    },
    facts: {
      event: {
        slug,
        name: "XV de Ana",
        type: "xv",
        startsAt: "2026-10-03T19:00:00-05:00",
        timeZone: "America/Bogota",
        venue: { name: "La Mansión", address: "Santa Elena" },
      },
    },
    content: {
      hero: {
        eyebrow: "Una noche especial",
        title: "XV",
        protagonist: "Ana",
        venueLabel: "La Mansión · Santa Elena",
      },
      invitation: {
        heading: "Celebremos juntos",
        paragraphs: ["Será una noche inolvidable."],
        signature: "Ana",
      },
      details: [
        {
          kind: "dress-code",
          title: "Vestuario",
          body: "Formal",
        },
      ],
      footer: { hashtag: "#AnaXV", message: "Con cariño" },
    },
    assets: [],
    capabilities: ["countdown", "guest-personalization"],
    designPreferences: { mood: "celebratory", density: "airy", motion: "subtle" },
    resolvedDesignPlan: { key: "celebration-portrait", revision: 1 },
    layoutKey: "portrait-ceremony",
    variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
    themeTokens: { colorPalette: "ivory-gold", typography: "serif-sans" },
  };
}
