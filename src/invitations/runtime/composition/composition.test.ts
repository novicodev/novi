import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { XV_VISUAL_WORLDS } from "@/lib/project-brief/definition";
import { SHARED_RUNTIME_LAYOUT_KEYS } from "../types";
import { NARRATIVE_ROLES } from "../narrative";
import { resolveDesignConfig } from "../resolveDesignConfig";
import { ContentConfigSchema, DesignConfigSchema, type CapabilityConfig } from "../invitationConfigV1";
import {
  ALIGNMENTS, CONTENT_WIDTHS, DENSITIES, SECTION_LAYOUTS, SEMANTIC_SLOTS,
  SURFACE_ROLES, TRANSITIONS, CompositionBeatSchema, CompositionPlanSchema, ContentProfileSchema, SectionFrameSchema,
} from "./contracts";
import { deriveContentProfile } from "./contentProfile";
import {
  COMPOSITION_PLAN_CATALOG, WORLD_COMPOSITION_TUPLES, getCompositionPlan,
  isCompositionCompatible, resolveCompositionBeats, resolveCompositionPlan,
} from "./catalog";

function content(momentCount = 1) {
  return ContentConfigSchema.parse({
    hero: { title: "XV", protagonist: "Ana" },
    narrative: {},
    moments: Array.from({ length: momentCount }, (_, index) => ({
      kind: ["ceremony", "reception", "event"][index],
      date: "2027-10-03", time: "19:00", venue: { name: "Casa", address: "Calle 1" },
    })),
    details: {}, footer: null,
  });
}
const ref = { key: "garden-editorial", revision: 1 } as const;
const profile = () => deriveContentProfile({ content: content(), capabilities: {}, assets: [] });

describe("closed composition grammar", () => {
  it("defines the exact vocabularies and all narrative slots", () => {
    expect(SURFACE_ROLES).toEqual(["canvas", "soft", "contrast", "media"]);
    expect(DENSITIES).toEqual(["compact", "balanced", "spacious"]);
    expect(CONTENT_WIDTHS).toEqual(["text", "content", "wide", "full"]);
    expect(ALIGNMENTS).toEqual(["start", "center"]);
    expect(SECTION_LAYOUTS).toEqual(["stack", "split", "cluster", "feature"]);
    expect(TRANSITIONS).toEqual(["continuous", "rule", "surface-shift", "media-release"]);
    for (const role of NARRATIVE_ROLES) expect(SEMANTIC_SLOTS).toContain(`narrative.${role}`);
    for (const slot of ["gallery", "music", "gift", "songRequest", "guestRsvp"]) expect(SEMANTIC_SLOTS).toContain(slot);
  });

  it("defines a reviewed grammar for every existing layout identity", () => {
    expect(COMPOSITION_PLAN_CATALOG.map((plan) => plan.key)).toEqual(SHARED_RUNTIME_LAYOUT_KEYS);
    for (const plan of COMPOSITION_PLAN_CATALOG) {
      expect(getCompositionPlan({ key: plan.key, revision: 1 })).toEqual(plan);
      const slots = plan.beats.flatMap((beat) => beat.slots);
      expect(new Set(slots).size).toBe(slots.length);
      expect(new Set(plan.beats.map((beat) => beat.id)).size).toBe(plan.beats.length);
      for (const beat of plan.beats) {
        expect(CompositionBeatSchema.safeParse(beat).success).toBe(true);
        expect(beat.omitWhenEmpty).toBe(true);
      }
      expect(plan.beats.find((beat) => beat.slots.includes("moments"))?.slots).toContain("countdown");
      expect(plan.beats.find((beat) => beat.slots.includes("venue"))?.slots).toContain("map");
      expect(plan.beats.find((beat) => beat.slots.includes("rsvp"))?.slots).toContain("narrative.closing");
    }
  });

  it.each([
    { surface: "unknown" }, { density: "airy" }, { width: "100%" },
    { alignment: "right" }, { layout: "grid" }, { transitionFromPrevious: "fade" },
    { className: "hidden" }, { style: { padding: 100 } }, { omitWhenEmpty: false },
  ])("rejects unknown frame values and executable presentation %#", (invalid) => {
    const frame = { surface: "canvas", density: "balanced", width: "content", alignment: "start", layout: "stack", transitionFromPrevious: "continuous", omitWhenEmpty: true };
    expect(SectionFrameSchema.safeParse({ ...frame, ...invalid }).success).toBe(false);
  });

  it("rejects unknown slots, duplicates, empty beats and arbitrary identities", () => {
    const beat = COMPOSITION_PLAN_CATALOG[0].beats[0];
    for (const slots of [[], ["HeroComponent"], ["hero", "hero"], ["#venue"]]) {
      expect(CompositionBeatSchema.safeParse({ ...beat, slots }).success).toBe(false);
    }
    for (const identity of [{ key: "custom", revision: 1 }, { key: ref.key, revision: 2 }, { ...ref, beats: [] }]) {
      expect(() => getCompositionPlan(identity)).toThrow();
    }
  });

  it("rejects invalid catalog definitions and freezes nested catalog data", () => {
    const plan = getCompositionPlan(ref);
    expect(() => plan.beats[0].slots.push("details")).toThrow();
    for (const invalid of [
      { ...plan, revision: 2 },
      { ...plan, beats: [] },
      { ...plan, beats: [plan.beats[0], plan.beats[0]] },
      { ...plan, heroContract: { key: "new-hero", revision: 1 } },
      { ...plan, compatibility: { ...plan.compatibility, capabilities: ["music"] } },
    ]) expect(CompositionPlanSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects configurable beats, sections and presentation fields at the persisted boundary", () => {
    const config = {
      plan: { key: "garden-ceremony", revision: 1 },
      composition: { layoutKey: "garden-editorial", variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" }, heroFocalPoint: "right" },
      theme: { colorPalette: "sage-rose", typography: "serif-sans" },
      decorations: [],
    };
    for (const extra of [{ beats: [] }, { sections: [] }, { order: ["venue"] }, { visibility: { venue: false } }, { className: "hidden" }, { componentId: "hero" }]) {
      expect(DesignConfigSchema.safeParse({ ...config, composition: { ...config.composition, ...extra } }).success).toBe(false);
    }
  });

  it("does not expose sections, beats or style controls in persisted config", () => {
    const source = readFileSync("src/invitations/runtime/invitationConfigV1.ts", "utf8");
    expect(source).not.toMatch(/\b(?:beats|sections|className|componentId|breakpoints)\s*:/);
    expect(source).not.toMatch(/import[^;]*(?:\.tsx|kit\/primitives)/);
  });
});

describe("content-driven compatibility and atomic omission", () => {
  it.each([1, 2, 3])("derives and supports %i moments with no narrative or media", (count) => {
    const value = deriveContentProfile({ content: content(count), capabilities: {}, assets: [] });
    expect(value.momentCount).toBe(count);
    expect(value.narrativeRoles).toEqual([]);
    expect(value.hasHeroMedia).toBe(false);
    for (const plan of COMPOSITION_PLAN_CATALOG) expect(isCompositionCompatible({ plan: { key: plan.key, revision: 1 }, profile: value })).toBe(true);
  });

  it("derives only normalized content, payloads and asset roles", () => {
    const input = content(2);
    input.narrative = { opening: { heading: "Hola", paragraphs: [] }, closing: { paragraphs: ["Nos vemos"] } };
    input.details = { dressCode: { code: "formal" }, gifts: { mode: "cash_envelopes" }, note: "Llegar temprano" };
    input.moments[0].venue.map = { provider: "google-maps", href: "https://maps.google.com/?q=Casa" };
    const result = deriveContentProfile({ content: input, capabilities: { countdown: { payload: { target: "event-start" }, fallback: "omit" } }, assets: [{ role: "hero" }, { role: "gallery" }] });
    expect(result).toMatchObject({ momentCount: 2, narrativeRoles: ["opening", "closing"], detailKinds: ["dressCode", "gifts", "note"], hasHeroMedia: true, galleryCount: 1, capabilities: ["countdown"], hasVenueMap: true, hasFooter: false });
    expect(JSON.stringify(result)).not.toMatch(/Ana|Hola|Casa|Nos vemos|formal|Calle/);
    const renamed = { ...input, hero: { title: "Otra identidad", protagonist: "Otra persona" } };
    expect(deriveContentProfile({ content: renamed, capabilities: { countdown: { payload: { target: "event-start" }, fallback: "omit" } }, assets: [{ role: "hero" }, { role: "gallery" }] })).toEqual(result);
  });

  it("omits complete empty beats and retains only populated slots of a group", () => {
    const resolved = resolveCompositionBeats({ plan: ref, profile: profile() });
    expect(resolved.map((beat) => beat.id)).toEqual(["hero", "moments", "venue"]);
    expect(resolved.find((beat) => beat.id === "moments")?.slots).toEqual(["moments"]);
    expect(resolved.find((beat) => beat.id === "venue")?.slots).toEqual(["venue"]);
    expect(resolved.some((beat) => beat.id === "response")).toBe(false);
    expect(JSON.stringify(resolved)).not.toContain("narrative.closing");
  });

  it("allows closing alone to retain the response group without advertising RSVP", () => {
    const input = content(); input.narrative.closing = { paragraphs: ["Texto aprobado"] };
    const value = deriveContentProfile({ content: input, capabilities: {}, assets: [] });
    expect(resolveCompositionBeats({ plan: ref, profile: value }).find((beat) => beat.id === "response")?.slots).toEqual(["narrative.closing"]);
  });

  it("keeps guest eligibility request-scoped and reserved capabilities unavailable", () => {
    const value = deriveContentProfile({ content: content(), capabilities: { guestPersonalization: { payload: { source: "invitation-token" }, fallback: "omit" } }, assets: [{ role: "gallery" }] });
    const slots = resolveCompositionBeats({ plan: ref, profile: value, guest: { name: "Invitada" } }).flatMap((beat) => beat.slots);
    expect(slots).toContain("guestGreeting");
    expect(resolveCompositionBeats({ plan: ref, profile: value }).flatMap((beat) => beat.slots)).not.toContain("guestGreeting");
    expect(resolveCompositionBeats({ plan: ref, profile: profile(), guest: { name: "Invitada" } }).flatMap((beat) => beat.slots)).not.toContain("guestGreeting");
    expect(JSON.stringify(value)).not.toContain("Invitada");
    expect(slots).toContain("gallery");
    for (const slot of ["music", "gift", "songRequest", "guestRsvp"]) expect(slots).not.toContain(slot);
  });

  it.each(["moments", "venue", "rsvp", "gallery"] as const)("requires an available semantic destination for a %s transition", (target) => {
    const input = content();
    input.narrative.transition = { paragraphs: ["Copy aprobado"], target };
    const before = deriveContentProfile({ content: input, capabilities: {}, assets: [] });
    const slots = resolveCompositionBeats({ plan: ref, profile: before }).flatMap((beat) => beat.slots);
    expect(slots.includes("narrative.transition")).toBe(["moments", "venue"].includes(target));
    const after = deriveContentProfile({ content: input, capabilities: {
      whatsappRsvp: { payload: { phone: "573001234567", message: "Confirmo." }, fallback: "omit" },
    }, assets: [{ role: "gallery" }] });
    expect(resolveCompositionBeats({ plan: ref, profile: after }).flatMap((beat) => beat.slots)).toContain("narrative.transition");
    expect(input.narrative.transition.paragraphs).toEqual(["Copy aprobado"]);
  });

  it("keeps un-targeted transition copy and rejects orphaned target metadata", () => {
    const input = content(); input.narrative.transition = { heading: "Nuevo capítulo", paragraphs: [] };
    const value = deriveContentProfile({ content: input, capabilities: {}, assets: [] });
    expect(resolveCompositionBeats({ plan: ref, profile: value }).flatMap((beat) => beat.slots)).toContain("narrative.transition");
    expect(ContentProfileSchema.safeParse({ ...profile(), transitionTarget: "gallery" }).success).toBe(false);
  });

  it("covers every optional canonical capability combination and grouped payload", () => {
    for (let mask = 0; mask < 8; mask++) {
      const capabilities: CapabilityConfig = {
        ...(mask & 1 ? { countdown: { payload: { target: "event-start" as const }, fallback: "omit" as const } } : {}),
        ...(mask & 2 ? { guestPersonalization: { payload: { source: "invitation-token" as const }, fallback: "omit" as const } } : {}),
        ...(mask & 4 ? { whatsappRsvp: { payload: { phone: "573001234567", message: "Confirmo." }, fallback: "omit" as const } } : {}),
      };
      const value = deriveContentProfile({ content: content(), capabilities, assets: [] });
      for (const plan of COMPOSITION_PLAN_CATALOG) {
        const slots = resolveCompositionBeats({ plan: { key: plan.key, revision: 1 }, profile: value, guest: { name: "Invitada" } }).flatMap((beat) => beat.slots);
        expect(slots.includes("countdown")).toBe(Boolean(mask & 1));
        expect(slots.includes("guestGreeting")).toBe(Boolean(mask & 2));
        expect(slots.includes("rsvp")).toBe(Boolean(mask & 4));
      }
    }
  });

  it("bounds hero/gallery counts and excludes decoration media", () => {
    const value = deriveContentProfile({ content: content(), capabilities: {}, assets: Array.from({ length: 24 }, () => ({ role: "gallery" as const })) });
    expect(value.galleryCount).toBe(24);
    expect(value.hasHeroMedia).toBe(false);
    expect(deriveContentProfile({ content: content(), capabilities: {}, assets: [{ role: "decoration" }] })).toEqual(profile());
    expect(() => deriveContentProfile({ content: content(), capabilities: {}, assets: Array.from({ length: 25 }, () => ({ role: "gallery" as const })) })).toThrow();
  });

  it("summarizes all narrative roles and omits whitespace-only optional copy", () => {
    const input = content();
    input.narrative = Object.fromEntries(NARRATIVE_ROLES.map((role) => [role, { paragraphs: ["Texto aprobado"] }]));
    input.details = { note: " " };
    input.footer = { message: " ", hashtag: " " };
    const value = deriveContentProfile({ content: input, capabilities: {}, assets: [] });
    expect(value.narrativeRoles).toEqual(NARRATIVE_ROLES);
    expect(value.detailKinds).toEqual([]);
    expect(value.hasFooter).toBe(false);
    const slots = resolveCompositionBeats({ plan: ref, profile: value }).flatMap((beat) => beat.slots);
    for (const role of NARRATIVE_ROLES) expect(slots).toContain(`narrative.${role}`);
    expect(slots).not.toContain("footer");
  });

  it("rejects profile vocabulary and invalid profile combinations", () => {
    for (const invalid of [
      { ...profile(), narrativeRoles: ["quote"] },
      { ...profile(), narrativeRoles: ["opening", "opening"] },
      { ...profile(), detailKinds: ["html"] },
      { ...profile(), capabilities: ["music"] },
      { ...profile(), capabilities: ["countdown", "countdown"] },
      { ...profile(), galleryCount: -1 },
      { ...profile(), galleryCount: 1.5 },
      { ...profile(), galleryCount: 24, hasHeroMedia: true },
      { ...profile(), slug: "private-identity" },
    ]) {
      expect(isCompositionCompatible({ plan: ref, profile: invalid })).toBe(false);
      expect(() => resolveCompositionBeats({ plan: ref, profile: invalid })).toThrow();
    }
  });

  it("fails closed on invalid normalized inputs and incompatible counts", () => {
    expect(() => deriveContentProfile({ content: { ...content(), narrative: { opening: { paragraphs: [], attribution: "Ana" } } }, capabilities: {}, assets: [] })).toThrow();
    expect(() => deriveContentProfile({ content: content(), capabilities: { music: { payload: {} } } as unknown as CapabilityConfig, assets: [] })).toThrow();
    expect(() => deriveContentProfile({ content: content(), capabilities: {}, assets: [{ role: "hero" }, { role: "hero" }] })).toThrow();
    expect(isCompositionCompatible({ plan: ref, profile: { ...profile(), momentCount: 0 } })).toBe(false);
    expect(isCompositionCompatible({ plan: ref, profile: { ...profile(), galleryCount: 25 } })).toBe(false);
  });

  it("uses reviewed world/plan tuples without changing the active brief adapter", () => {
    for (const tuple of WORLD_COMPOSITION_TUPLES) {
      const result = resolveDesignConfig({ brief: {
        definitionId: "brief-v3", definitionVersion: 3, revision: 1,
        title: "Fixture", summary: null, content: { world: tuple.visualWorld, sensations: ["intima"] },
      } });
      if (!result.ok) throw new Error("Expected registered world mapping");
      expect(tuple.plan.key).toBe(result.data.config.composition.layoutKey);
    }
    expect([...new Set(WORLD_COMPOSITION_TUPLES.map((tuple) => tuple.visualWorld))].sort()).toEqual([...XV_VISUAL_WORLDS].sort());
    expect(resolveCompositionPlan({ visualWorld: "jardin_encantado", plan: ref, profile: profile() })).toMatchObject({ ok: true, plan: { key: ref.key } });
    for (const input of [
      { visualWorld: "unknown", plan: ref, profile: profile() },
      { visualWorld: "jardin_encantado", plan: { key: "night-editorial", revision: 1 }, profile: profile() },
      { visualWorld: "noche_de_gala", plan: ref, profile: profile() },
    ]) expect(resolveCompositionPlan(input).ok).toBe(false);
  });
});
