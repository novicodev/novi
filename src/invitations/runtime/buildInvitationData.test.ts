import { describe, expect, it } from "vitest";
import { defaultConfig } from "@/invitations/legacy/templates/basic-event-v1/config";
import { buildSharedRuntimeDraft, resolveSharedRuntimeCapabilities } from "./buildInvitationData";
import type { ResolvedDesignPlan } from "./resolveDesignPlan";
import type { RuntimeFacts } from "./runtimeFacts";
import { SharedRuntimeDraftDocumentSchema } from "./schema";

const sharedPlan: ResolvedDesignPlan = {
  key: "garden-ceremony",
  revision: 1,
  layoutKey: "garden-editorial",
  variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
  themeTokens: { colorPalette: "sage-rose", typography: "serif-sans" },
  designPreferences: { mood: "romantic", density: "balanced", motion: "subtle" },
  capabilities: ["countdown", "guest-personalization"],
  assets: [{ assetId: "550e8400-e29b-41d4-a716-446655440000", role: "hero", alt: "Ana" }],
  provenance: { source: "approved-runtime-brief", sourceRevision: 2, briefDefinitionId: "brief-v3", briefDefinitionVersion: 3 },
};

const sourceSnapshots = {
  facts: { fingerprint: "a".repeat(64) },
  brief: { revision: 1, fingerprint: "b".repeat(64) },
  assets: { count: 1, fingerprint: "c".repeat(64) },
};

const runtimeFacts: RuntimeFacts = {
  event: {
    name: { value: "XV de Ana", source: "event.name" },
    slug: { value: "ana-xv", source: "event.slug" },
    type: { value: "xv", source: "form_answers.type" },
  },
  protagonists: { presence: "present", value: "Ana", sources: ["form_answers.xvDisplayName"] },
  hosts: { presence: "absent", reason: "not-provided" },
  approvedMessage: { presence: "absent", reason: "not-provided" },
  moments: { presence: "present", value: [], sources: [] },
  reservedColors: { presence: "absent", reason: "not-provided" },
  mapsCandidates: { presence: "present", value: [], sources: [] },
  rsvpCandidate: { presence: "present", value: { channel: "whatsapp", contact: "+57 300 123 4567" }, sources: ["form_answers.xvRsvpPhone"] },
  music: { presence: "present", value: { requested: true, eligible: true }, sources: ["form_answers.xvWantsMusic"] },
};

describe("buildSharedRuntimeDraft", () => {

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
      sourceSnapshots,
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
      sourceSnapshots,
    });
    expect(missing).toMatchObject({ ok: false, error: expect.stringContaining("Faltan") });

    const config = {
      ...defaultConfig,
      countdown: { ...defaultConfig.countdown, enabled: true },
      rsvp: { ...defaultConfig.rsvp, enabled: true, whatsappNumber: "+57 300 123 4567" },
      musicUrl: "https://cdn.example/track.mp3",
    };
    expect(resolveSharedRuntimeCapabilities(config, ["music", "noviRsvp", "guestManagement"].map((entitlement) => ({ entitlement, source: "manual-grant" as const })), runtimeFacts))
      .toEqual(["countdown", "guest-personalization"]);
    expect(resolveSharedRuntimeCapabilities(config, [{ entitlement: "noviRsvp", source: "manual-grant" }], runtimeFacts))
      .toEqual(["countdown"]);

    const unavailableCapability = buildSharedRuntimeDraft({
      config: {
        ...defaultConfig,
        event: { ...defaultConfig.event, name: "XV de Ana", type: "xv", date: "2026-10-03", time: "19:00", protagonists: "Ana" },
        hero: { ...defaultConfig.hero, title: "Ana" },
        location: { ...defaultConfig.location, name: "La Mansión", address: "Santa Elena" },
      },
      identity: { eventSlug: "event" },
      designPlan: { ...sharedPlan, capabilities: ["music"] },
      capturedAt: "2026-09-18T12:00:00.000Z",
      sourceSnapshots,
    });
    expect(unavailableCapability).toMatchObject({ ok: false, error: expect.stringContaining("music") });
  });
});
