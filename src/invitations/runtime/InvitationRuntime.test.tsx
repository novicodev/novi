import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InvitationRuntime } from "./InvitationRuntime";
import { SHARED_RUNTIME_LAYOUT_CATALOG } from "./layouts/catalog";
import { resolveSharedRuntimeTheme } from "./theme";
import type { SharedRuntimeInvitationData } from "./types";

const sharedData: SharedRuntimeInvitationData = {
  schemaVersion: 1,
  release: { implementationKey: "shared-runtime", version: 1 },
  provenance: {
    source: "event-form-answers", sourceRevision: 1, capturedAt: "2026-09-18T12:00:00-05:00",
    sources: { facts: { fingerprint: "a".repeat(64) }, brief: { revision: 0, fingerprint: "b".repeat(64) }, assets: { count: 1, fingerprint: "c".repeat(64) } },
  },
  facts: {
    event: {
      slug: "ana-xv",
      name: "XV de Ana",
      type: "xv",
      startsAt: "2026-10-03T19:00:00-05:00",
      timeZone: "America/Bogota",
      venue: { name: "La Mansión", address: "Santa Elena", mapProvider: "google-maps", placeId: "ChIJ123" },
    },
  },
  content: {
    hero: { title: "XV", protagonist: "Ana" },
    invitation: { paragraphs: ["Será una noche inolvidable."] },
    details: [{ kind: "dress-code", title: "Vestuario", body: "Formal" }],
    footer: { message: "Con cariño", hashtag: "#AnaXV" },
  },
  capabilities: ["countdown", "guest-personalization", "rsvp-whatsapp", "venue-map"],
  designPreferences: { mood: "celebratory", density: "airy", motion: "subtle" },
  resolvedDesignPlan: { key: "celebration-portrait", revision: 1 },
  layoutKey: "portrait-ceremony",
  variants: { hero: "framed-portrait", details: "stacked-cards", rsvp: "inline" },
  themeTokens: { colorPalette: "ivory-gold", typography: "serif-sans" },
  assets: [{ path: "runtime/a/b.jpg", role: "hero", alt: "Ana", src: "https://example.test/ana.jpg" }],
  guest: { name: "María" },
  rsvp: { channel: "whatsapp", phone: "573001112233", message: "Confirmo" },
  music: null,
  theme: resolveSharedRuntimeTheme({ layoutKey: "portrait-ceremony", typography: "serif-sans" }),
};

describe("InvitationRuntime", () => {
  it("renders only catalog beats in the reviewed order for every plan", async () => {
    const expected: Record<string, string[]> = {
      "portrait-ceremony": ["hero", "welcome", "moments", "venue", "details", "response", "footer"],
      "garden-editorial": ["hero", "welcome", "moments", "venue", "details", "response", "footer"],
      "night-editorial": ["hero", "welcome", "moments", "details", "venue", "response", "footer"],
      "artwork-celebration": ["hero", "moments", "welcome", "venue", "details", "response", "footer"],
    };
    for (const layout of SHARED_RUNTIME_LAYOUT_CATALOG) {
      const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
        ...sharedData,
        layoutKey: layout.layoutKey,
        variants: layout.variants,
        theme: resolveSharedRuntimeTheme({ layoutKey: layout.layoutKey }),
      } }));
      expect([...markup.matchAll(/data-beat="([^"]+)"/g)].map((match) => match[1])).toEqual(expected[layout.layoutKey]);
      expect(markup).not.toContain("Nos encantará celebrar contigo");
      expect(markup).not.toContain("¿Nos acompañas?");
    }
  });

  it("omits empty beats and their frame, surface and decoration", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
      ...sharedData,
      guest: null,
      capabilities: [],
      rsvp: null,
      narrative: {},
      content: { ...sharedData.content, invitation: { paragraphs: [] }, details: [], footer: null },
      decorations: [{ assetKey: "watercolor-wash-v1", placement: "background-texture" }],
    } }));
    expect([...markup.matchAll(/data-beat="([^"]+)"/g)].map((match) => match[1])).toEqual(["hero", "moments", "venue"]);
    expect(markup).not.toContain("background-texture");
    expect(markup).not.toContain("data-surface-role=\"contrast\"");
  });

  it("groups two moments with countdown and directions with venue facts", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
      ...sharedData,
      moments: [
        { kind: "ceremony", date: "2027-10-03", time: "17:00", venue: { name: "Capilla", address: "Calle 1", map: { provider: "google-maps", href: "https://maps.google.com/?q=Capilla" } } },
        { kind: "reception", date: "2027-10-03", time: "19:00", venue: { name: "Salón", address: "Calle 2" } },
      ],
    } }));
    expect(markup.match(/data-beat="moments"/g)).toHaveLength(1);
    expect(markup).toContain("Capilla");
    expect(markup).toContain("Salón");
    expect(markup).toContain("https://maps.google.com/?q=Capilla");
    expect(markup.match(/data-beat="venue"/g)).toHaveLength(1);
    expect(markup).toContain("shared-runtime__countdown");
  });

  it("renders the cataloged hero tuple and keeps structural copy outside its content budget", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
      ...sharedData,
      assets: [],
      heroFocalPoint: "top",
      content: {
        ...sharedData.content,
        hero: { title: "Ana", protagonist: "Ana", eyebrow: "E".repeat(61), venueLabel: "V".repeat(81) },
      },
    } }));
    expect(markup).toContain('data-hero-text-zone="bottom"');
    expect(markup).toContain('data-hero-overlay="solid-panel"');
    expect(markup).toContain('data-hero-has-media="false"');
    expect(markup).toContain('data-hero-focal-point="top"');
    expect(markup).toContain("shared-runtime__hero-fallback");
    expect(markup).not.toContain("E".repeat(61));
    expect(markup).not.toContain("V".repeat(81));
    expect(markup).not.toContain("shared-runtime__protagonist");
    expect(markup).toContain("La Mansión");
  });

  it("loads the literal shared-runtime@1 renderer with validated shared data", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: sharedData }));

    expect(markup).toContain('data-runtime-release="shared-runtime@1"');
    expect(markup).toContain('data-runtime-layout="portrait-ceremony"');
    expect(markup).toContain("Esta invitación es para");
    expect(markup).toContain("https://www.google.com/maps/search/?api=1");
    expect(markup).toContain("https://wa.me/573001112233");
    expect(markup).not.toContain("?guest=");
  });

  it("omits empty narrative wrappers in every layout, including signature-only transitional data", async () => {
    for (const layout of SHARED_RUNTIME_LAYOUT_CATALOG) {
      for (const narrative of [undefined, {}]) {
        const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
          ...sharedData,
          layoutKey: layout.layoutKey,
          content: { ...sharedData.content, invitation: { paragraphs: [], signature: "Firma huérfana" } },
          narrative,
        } }));
        expect(markup).not.toContain("shared-runtime__invitation");
        expect(markup).not.toContain("Firma huérfana");
      }
    }
  });

  it("renders authored named narrative slots without creating transition links or guest copy", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: {
      ...sharedData,
      narrative: {
        opening: { heading: "Apertura aprobada", paragraphs: [], attribution: "Autor" },
        reflection: { paragraphs: ["Reflexión aprobada"] },
        transition: { paragraphs: ["Transición aprobada"] },
        closing: { paragraphs: ["Cierre aprobado"] },
      },
    } }));
    expect(markup.match(/shared-runtime__narrative/g)).toHaveLength(4);
    for (const text of ["Apertura aprobada", "Reflexión aprobada", "Transición aprobada", "Cierre aprobado", "Autor"]) {
      expect(markup).toContain(text);
    }
    expect(markup).not.toContain('href="#gallery"');
    expect(markup).not.toContain("Será una noche inolvidable.");
  });

  it("omits incomplete capability UI rather than rendering a partial RSVP or music control", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({
      data: {
        ...sharedData,
        capabilities: ["rsvp-whatsapp", "music"],
        rsvp: null,
        music: null,
      },
    }));

    expect(markup).not.toContain("Confirmar por WhatsApp");
    expect(markup).not.toContain("shared-runtime__music");
  });

  it("renders every cataloged choreography through the same renderer and semantic preset contract", async () => {
    for (const layout of SHARED_RUNTIME_LAYOUT_CATALOG) {
      const theme = resolveSharedRuntimeTheme({
        layoutKey: layout.layoutKey,
        colorPalette: layout.visualPreset.id === "night" ? "midnight-lilac" : "ivory-gold",
        typography: "serif-sans",
      });
      const markup = renderToStaticMarkup(await InvitationRuntime({
        data: {
          ...sharedData,
          resolvedDesignPlan: { key: layout.designPlanKey, revision: 1 },
          layoutKey: layout.layoutKey,
          variants: layout.variants,
          themeTokens: { colorPalette: theme.colorPalette, typography: theme.typography },
          theme,
        },
      }));

      expect(markup).toContain(`data-runtime-layout="${layout.layoutKey}"`);
      expect(markup).toContain(`data-visual-preset="${layout.visualPreset.id}"`);
      expect(markup).toContain(`data-hero-variant="${layout.variants.hero}"`);
      expect(markup).toContain(`data-hero-focal-point="${layout.visualPreset.heroFocalPoint}"`);
    }
  });

  it("renders only cataloged Novi decorations at their semantic placements", async () => {
    const markup = renderToStaticMarkup(await InvitationRuntime({
      data: {
        ...sharedData,
        decorations: [
          { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
          { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
        ],
      },
    }));

    expect(markup).toContain('data-decoration-placement="hero-corners"');
    expect(markup).toContain('/novi-assets/v1/gardenia-corners.png');
    expect(markup).toContain('data-decoration-placement="section-divider"');
    expect(markup).toContain('/novi-assets/v1/champagne-arc-divider.svg');
  });
});
