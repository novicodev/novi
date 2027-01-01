import { describe, expect, it } from "vitest";
import {
  baseEventFormDefinition,
  eventTypeDeltas,
  getEventFormDefinition,
  mergeFormDefinitions,
} from "./registry";
import { STORY_FIGURE_IDS, storyPhraseId } from "./storyFigures";
import type { EventFormDefinition } from "./types";

const graph = { version: 1, start: "start", review: "review", nodes: [], edges: [] } as const;

/**
 * R1 — Declarative EventFormDefinition Registry (event-onboarding delta).
 *
 * RED→GREEN contract (tasks 1.2/1.3): `getEventFormDefinition(eventType)` MUST
 * resolve the merged definition for a valid EventType (base + per-type delta)
 * with stable field ids, and MUST return the base unchanged for types without a
 * registered delta. Group A (essentials) lives in section `event`; group B
 * (invitation content) lives in section `content`; groups C/D are out of scope.
 */

/** Every field id a WU-1 definition MAY expose, per design D5 (stable ids). */
const EXPECTED_FIELD_IDS = [
  "celebrant",
  "date",
  "time",
  "location",
  "address",
  "guestCount",
  "additionalInfo",
  "coupleNames",
  "ceremonyInfo",
  "hosts",
  "message",
  "welcome",
  "celebrationInfo",
  "dressCode",
  "gifts",
  "rsvp",
  "ceremonyType",
  "ceremonyVenue",
  "ceremonyAddress",
  "ceremonyTime",
  "ceremonyMapsUrl",
  "mapsUrl",
  "coupleStory",
  "storyFigures",
  ...STORY_FIGURE_IDS.map(storyPhraseId),
  "musicInfo",
  "dressCodeNotes",
  "hasReservedColors",
  "reservedColors",
  "reservedColorsOther",
  "children",
  "giftRegistryUrl",
  "giftDetails",
  "rsvpPhone",
  "rsvpDeadline",
  "largePartyNotes",
  "intimatePartyNotes",
] as const;

function fieldIds(def: EventFormDefinition): string[] {
  return def.sections.flatMap((s) => s.fields.map((f) => f.id));
}

describe("getEventFormDefinition — base + delta merge", () => {
  it("resolves boda as base sections plus boda-specific fields with stable ids", () => {
    const def = getEventFormDefinition("boda");
    const ids = fieldIds(def);

    // Base fields (group A in `event`, group B in `content`) survive the merge.
    for (const id of ["celebrant", "date", "time", "location", "address", "guestCount", "additionalInfo"]) {
      expect(ids).toContain(id);
    }
    for (const id of ["hosts", "message", "welcome", "celebrationInfo", "dressCode", "gifts", "rsvp"]) {
      expect(ids).toContain(id);
    }
    // Boda delta fields (coupleNames, ceremonyInfo) are present exactly once.
    expect(ids.filter((id) => id === "coupleNames")).toHaveLength(1);
    expect(ids.filter((id) => id === "ceremonyInfo")).toHaveLength(1);

    // The capture is split into small, intent-based sections.
    const eventSection = def.sections.find((s) => s.id === "event-essentials");
    const contentSection = def.sections.find((s) => s.id === "content-story");
    expect(eventSection?.fields.map((f) => f.id)).toContain("coupleNames");
    expect(contentSection?.fields.map((f) => f.id)).toContain("ceremonyInfo");

    // Boda-specific field is NOT part of the plain base (delta really merges).
    expect(fieldIds(baseEventFormDefinition)).not.toContain("coupleNames");
  });

  it("returns the base definition unchanged for an unknown event type", () => {
    const def = getEventFormDefinition("baby-shower");
    expect(def).toEqual(baseEventFormDefinition);
    expect(fieldIds(def)).toEqual(fieldIds(baseEventFormDefinition));
  });

  it("resolves every valid EventType without crashing", () => {
    for (const type of ["boda", "xv", "cumpleanos", "otro"] as const) {
      const def = getEventFormDefinition(type);
      expect(def.sections.length).toBeGreaterThan(0);
      expect(def.sections.some((s) => s.fields.length > 0)).toBe(true);
    }
    // XV owns a dedicated definition; the remaining general types keep base.
    expect(getEventFormDefinition("xv")).not.toEqual(baseEventFormDefinition);
    expect(getEventFormDefinition("cumpleanos")).toEqual(baseEventFormDefinition);
    expect(getEventFormDefinition("otro")).toEqual(baseEventFormDefinition);
  });

  it("registers the simplified XV v2 route and keeps ceremony fields conditional", () => {
    const def = getEventFormDefinition("xv");
    const ids = fieldIds(def);

    expect(ids).toEqual(expect.arrayContaining([
      "xvDisplayName", "xvDate", "xvHosts", "hasReligiousCeremony",
      "ceremonyVenue", "receptionVenue", "xvCopyMode", "xvSourceText",
      "xvRsvpPhone", "xvRsvpContact",
    ]));
    expect(def.graph?.version).toBe(2);
    expect(def.graph?.nodes.map((node) => node.sectionId)).toEqual([
      "xv-essentials", "xv-celebration", "xv-content", "revisar",
    ]);
    expect(def.sections.find((section) => section.id === "xv-celebration")?.fields.find((field) => field.id === "ceremonyVenue")?.visibleWhen)
      .toEqual({ equals: { field: "hasReligiousCeremony", value: "yes" } });
  });

  it("orders XV content questions and gates optional details declaratively", () => {
    const definition = getEventFormDefinition("xv");
    const fields = definition.sections.find((section) => section.id === "xv-content")!.fields;
    const ids = fields.map((field) => field.id);

    expect(ids).toEqual([
      "xvTextMode", "xvWelcome", "xvTextAdjustment", "xvDedication", "xvGuestInfo",
      "xvDressCode", "xvDressCodeNotes", "xvHasReservedColors", "xvReservedColors",
      "xvReservedColorsOther", "xvRsvpPhone", "xvRsvpDeadline", "xvGifts",
      "xvGiftDetails", "xvGuestInstructions", "xvWantsMusic", "xvMusicInfo", "xvSpecialNotes",
    ]);
    expect(fields.find((field) => field.id === "xvGiftDetails")?.visibleWhen).toEqual({
      in: { field: "xvGifts", values: ["cash_envelopes", "other"] },
    });
    expect(fields.find((field) => field.id === "xvMusicInfo")?.visibleWhen).toEqual({
      equals: { field: "xvWantsMusic", value: true },
    });
  });

  it("marks boda coupleNames as REQUIRED (user decision — protagonists are a boda essential)", () => {
    const def = getEventFormDefinition("boda");
    const coupleNames = def.sections.flatMap((s) => s.fields).find((f) => f.id === "coupleNames");
    // WU-3 review carry: boda without protagonists must fail validation, so the
    // delta declares the essential required (composes with D6 — required is UX
    // per section; the server schema stays permissive).
    expect(coupleNames?.required).toBe(true);
    // The superseded base celebrant keeps its own required flag untouched.
    const celebrant = def.sections.flatMap((s) => s.fields).find((f) => f.id === "celebrant");
    expect(celebrant?.required).toBe(true);
  });

  it("every WU-1 field id belongs to the known stable vocabulary (no drift)", () => {
    const def = getEventFormDefinition("boda");
    const ids = fieldIds(def);
    for (const id of ids) {
      expect(EXPECTED_FIELD_IDS).toContain(id);
    }
    // And the base never leaks group C/D fields (photos/music/logo are NOT questions).
    expect(ids).not.toContain("photos");
    expect(ids).not.toContain("music");
    expect(ids).not.toContain("logo");
  });
});

describe("registry purity", () => {
  it("does not mutate the shared base definition when resolving a delta", () => {
    const baseBefore = JSON.stringify(baseEventFormDefinition);
    getEventFormDefinition("boda");
    getEventFormDefinition("otro");
    expect(JSON.stringify(baseEventFormDefinition)).toBe(baseBefore);
  });

  it("carries an optional navigation graph through definition merges", () => {
    const versioned: EventFormDefinition = { sections: [], graph: { ...graph, nodes: [], edges: [] } };
    expect(mergeFormDefinitions(baseEventFormDefinition, versioned).graph).toEqual(graph);
  });

  it("registers a concrete boda branch that rejoins before review", () => {
    const def = getEventFormDefinition("boda");
    expect(def.graph?.version).toBe(1);
    expect(def.graph?.start).toBe("contact");
    expect(def.graph?.review).toBe("review");
    expect(def.graph?.edges).toEqual(expect.arrayContaining([
      expect.objectContaining({ from: "logistics", to: "large-party" }),
      expect.objectContaining({ from: "logistics", to: "intimate-party" }),
      expect.objectContaining({ from: "large-party", to: "story" }),
      expect.objectContaining({ from: "intimate-party", to: "story" }),
      expect.objectContaining({ from: "details", to: "review" }),
    ]));
    expect(fieldIds(def)).toEqual(expect.arrayContaining(["largePartyNotes", "intimatePartyNotes"]));
  });

  it("mergeFormDefinitions appends delta fields and keeps base order stable", () => {
    const merged = mergeFormDefinitions(baseEventFormDefinition, eventTypeDeltas.boda);
    const ids = fieldIds(merged);
    // Base field order is preserved at the front of each section.
    const eventIds = merged.sections.find((s) => s.id === "event-essentials")!.fields.map((f) => f.id);
    expect(eventIds[0]).toBe("celebrant");
    expect(eventIds[eventIds.length - 1]).toBe("coupleNames");
    expect(ids).toContain("ceremonyInfo");
  });
});
