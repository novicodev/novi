import { describe, expect, it } from "vitest";
import { defaultConfig } from "@/templates/basic-event-v1/config";
import { buildInvitationData, buildSharedRuntimeDraft, resolveSharedRuntimeCapabilities } from "./buildInvitationData";
import type { ResolvedDesignPlan } from "./resolveDesignPlan";
import { SharedRuntimeDraftDocumentSchema } from "./schema";

const sharedPlan: ResolvedDesignPlan = {
  key: "garden-ceremony",
  revision: 1,
  layoutKey: "garden-editorial",
  variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
  themeTokens: { colorPalette: "sage-rose", typography: "serif-sans" },
  designPreferences: { mood: "romantic", density: "balanced", motion: "subtle" },
  capabilities: ["countdown", "music", "rsvp-whatsapp", "guest-personalization"],
  assets: [{ assetId: "550e8400-e29b-41d4-a716-446655440000", role: "hero", alt: "Ana" }],
  provenance: { source: "approved-runtime-brief", sourceRevision: 2, briefDefinitionId: "brief-v3", briefDefinitionVersion: 3 },
};

describe("buildInvitationData", () => {
  it("uses the project slug and produces a schema-ready runtime document", () => {
    const config = {
      ...defaultConfig,
      event: {
        ...defaultConfig.event,
        name: "XV de Ana",
        slug: "event-internal",
        type: "xv",
        date: "2026-10-03",
        time: "19:00",
      },
      hero: { ...defaultConfig.hero, title: "XV", image: "/hero.jpg" },
      location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
    };

    const result = buildInvitationData(
      config,
      { eventSlug: "event-internal", projectSlug: "project-public" },
      { implementationKey: "catalina-xv", version: 1 },
    );

    expect(result?.event.slug).toBe("project-public");
    expect(result?.event.startsAt).toBe("2026-10-03T19:00:00-05:00");
    expect(result?.assets).toHaveLength(1);
  });

  it("does not build when confirmed runtime facts are incomplete", () => {
    expect(buildInvitationData(defaultConfig, { eventSlug: "event" }, { implementationKey: "catalina-xv", version: 1 })).toBeNull();
  });

  it("derives the hero title from the confirmed protagonist when no title was entered", () => {
    const result = buildInvitationData(
      {
        ...defaultConfig,
        event: {
          ...defaultConfig.event,
          name: "Samanta",
          protagonists: "Samanta",
          date: "2026-11-27",
          time: "19:00",
        },
        hero: { ...defaultConfig.hero, title: "" },
        location: { ...defaultConfig.location, name: "Argento Cristal", address: "Cra. 81 #34A-137" },
      },
      { eventSlug: "event" },
      { implementationKey: "catalina-xv", version: 1 },
    );

    expect(result?.content.hero.title).toBe("Samanta");
  });

  it("snapshots configured visual tokens without changing the selected release", () => {
    const result = buildInvitationData(
      {
        ...defaultConfig,
        event: { ...defaultConfig.event, name: "Ana", date: "2026-10-03", time: "19:00" },
        hero: { ...defaultConfig.hero, title: "Ana" },
        location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
        theme: { ...defaultConfig.theme, primaryColor: "#123456", secondaryColor: "#fedcba" },
      },
      { eventSlug: "ana" },
      { implementationKey: "isabella-jardin-luz", version: 1 },
    );

    expect(result?.release).toEqual({ implementationKey: "isabella-jardin-luz", version: 1 });
    expect(result?.theme).toMatchObject({ primary: "#123456", accent: "#fedcba" });
  });

  it("builds a deterministic shared draft from facts and a resolved plan without legacy asset URLs", () => {
    const config = {
      ...defaultConfig,
      event: { ...defaultConfig.event, name: "XV de Ana", type: "xv", date: "2026-10-03", time: "19:00", protagonists: "Ana" },
      hero: { ...defaultConfig.hero, title: "Ana", image: "https://legacy.example/ana.jpg" },
      gallery: ["https://legacy.example/gallery.jpg"],
      location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena", description: "Vestuario formal" },
      intro: { guestLabel: "Una noche especial", story: "Te esperamos" },
    };

    const result = buildSharedRuntimeDraft({
      config,
      identity: { eventSlug: "event-internal", projectSlug: "ana-xv" },
      designPlan: sharedPlan,
      capturedAt: "2026-09-18T12:00:00.000Z",
    });

    expect(result).toMatchObject({
      ok: true,
      data: {
        release: { implementationKey: "shared-runtime", version: 1 },
        facts: { event: { slug: "ana-xv", startsAt: "2026-10-03T19:00:00-05:00" } },
        resolvedDesignPlan: { key: "garden-ceremony", revision: 1 },
        assets: sharedPlan.assets,
        provenance: { source: "approved-runtime-brief", sourceRevision: 2 },
      },
    });
    expect(JSON.stringify(result)).not.toContain("legacy.example");
    if (!result.ok) throw new Error("Expected a shared runtime draft");
    expect(SharedRuntimeDraftDocumentSchema.parse(result.data)).toMatchObject(result.data);
  });

  it("requires complete facts and translates only executable product capabilities", () => {
    const missing = buildSharedRuntimeDraft({
      config: defaultConfig,
      identity: { eventSlug: "event" },
      designPlan: sharedPlan,
      capturedAt: "2026-09-18T12:00:00.000Z",
    });
    expect(missing).toMatchObject({ ok: false, error: expect.stringContaining("Faltan") });

    const config = {
      ...defaultConfig,
      countdown: { ...defaultConfig.countdown, enabled: true },
      rsvp: { ...defaultConfig.rsvp, enabled: true, whatsappNumber: "+57 300 123 4567" },
      musicUrl: "https://cdn.example/track.mp3",
    };
    expect(resolveSharedRuntimeCapabilities(config, ["music", "whatsappRsvp", "guestManagement"]))
      .toEqual(["countdown", "guest-personalization"]);
    expect(resolveSharedRuntimeCapabilities(config, ["noviRsvp"]))
      .toEqual(["countdown"]);
  });
});
