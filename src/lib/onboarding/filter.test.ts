import { describe, expect, it } from "vitest";
import {
  dropSupersededAnswers,
  dropSupersededFields,
  filterFormDefinition,
  pickVisibleAnswers,
  visibleFieldIds,
} from "./filter";
import { baseEventFormDefinition, getEventFormDefinition } from "./registry";
import type { AnswersTree, EventFormDefinition } from "./types";

/**
 * R2 / package-catalog delta — Capability-Filtered Definition Resolution.
 *
 * RED→GREEN contract (tasks 1.4/1.5): `filterFormDefinition(def, capabilities)`
 * MUST hide gated fields whose capability is absent, MUST keep gated fields
 * whose capability is present, MUST keep ungated fields, MUST treat unknown
 * capability IDs deterministically (ignored — never crash), and MUST NOT alter
 * the questions — only their visibility. `features` (copy display) is never a
 * gate. All packages share the SAME definition.
 */

function visibleIds(def: EventFormDefinition): string[] {
  return def.sections.flatMap((s) => s.fields.map((f) => f.id));
}

/** Gated field ids in the base definition (design D4 gates). */
const GATED = ["hosts", "dressCode", "gifts", "rsvp"] as const;

describe("filterFormDefinition", () => {
  it("hides gated fields whose capability is absent and keeps ungated fields", () => {
    const filtered = filterFormDefinition(baseEventFormDefinition, []);
    const ids = visibleIds(filtered);

    for (const id of GATED) {
      expect(ids).not.toContain(id);
    }
    // Ungated group-A fields remain visible with no capability present.
    for (const id of ["celebrant", "date", "time", "location", "address", "guestCount", "additionalInfo"]) {
      expect(ids).toContain(id);
    }
    // Ungated group-B fields without a capability gate also stay.
    for (const id of ["message", "welcome", "celebrationInfo"]) {
      expect(ids).toContain(id);
    }
  });

  it("keeps a gated field visible when its capability is present", () => {
    const filtered = filterFormDefinition(baseEventFormDefinition, ["rsvp", "hosts"]);
    const ids = visibleIds(filtered);
    expect(ids).toContain("rsvp");
    expect(ids).toContain("hosts");
    expect(ids).not.toContain("dressCode");
    expect(ids).not.toContain("gifts");
  });

  it("derives every tier's view from the SAME base definition (Básico/Pro/Premium)", () => {
    const basico = filterFormDefinition(baseEventFormDefinition, ["rsvp"]);
    const premium = filterFormDefinition(baseEventFormDefinition, ["rsvp", "hosts", "dress_code", "gifts"]);

    // Same questions, different visibility — gated subsets differ only.
    expect(visibleIds(basico)).toContain("rsvp");
    expect(visibleIds(basico)).not.toContain("hosts");
    expect(visibleIds(premium)).toEqual(
      expect.arrayContaining(["rsvp", "hosts", "dressCode", "gifts"]),
    );
    // Ungated fields are identical across tiers (same definition object family).
    const ungatedBase = visibleIds(filterFormDefinition(baseEventFormDefinition, []));
    expect(visibleIds(basico)).toEqual(expect.arrayContaining(ungatedBase));
    expect(visibleIds(premium)).toEqual(expect.arrayContaining(ungatedBase));
  });

  it("ignores unknown capability IDs deterministically and never crashes", () => {
    // A features-style display string and a nonsense ID must have zero effect.
    const filtered = filterFormDefinition(baseEventFormDefinition, [
      "rsvp",
      "Hasta 50 invitados", // features string — never a gate (package-catalog R1)
      "totally-unknown-capability",
    ]);
    const ids = visibleIds(filtered);
    expect(ids).toContain("rsvp"); // known ID still gates
    expect(ids).not.toContain("gifts");
    expect(ids).not.toContain("hosts");
  });

  it("returns a new definition and never mutates the input", () => {
    const before = JSON.stringify(baseEventFormDefinition);
    const filtered = filterFormDefinition(baseEventFormDefinition, ["rsvp"]);
    expect(filtered).not.toBe(baseEventFormDefinition);
    expect(JSON.stringify(baseEventFormDefinition)).toBe(before);
  });

  it("preserves section structure and the merged boda definition", () => {
    const boda = getEventFormDefinition("boda");
    const filtered = filterFormDefinition(boda, ["rsvp", "hosts", "dress_code", "gifts"]);
    // All boda fields visible under full Premium capabilities.
    const ids = visibleIds(filtered);
    for (const id of ["coupleNames", "ceremonyInfo", "hosts", "dressCode", "gifts", "rsvp"]) {
      expect(ids).toContain(id);
    }
    // Sections are preserved (same ids, same order) even when some fields hide.
    expect(filtered.sections.map((s) => s.id)).toEqual(["contact", "event-essentials", "event-logistics", "content-story", "content-details", "large-party", "intimate-party"]);
    const noCaps = filterFormDefinition(boda, []);
    expect(noCaps.sections.map((s) => s.id)).toEqual(["contact", "event-essentials", "event-logistics", "content-story", "content-details", "large-party", "intimate-party"]);
  });

  it("gates XV music questions together while leaving guest instructions available", () => {
    const withoutMusic = filterFormDefinition(getEventFormDefinition("xv"), []);
    const withMusic = filterFormDefinition(getEventFormDefinition("xv"), ["music"]);

    expect(visibleIds(withoutMusic)).not.toEqual(expect.arrayContaining(["xvWantsMusic", "xvMusicInfo"]));
    expect(visibleIds(withoutMusic)).toContain("xvGuestInstructions");
    expect(visibleIds(withMusic)).toEqual(expect.arrayContaining(["xvWantsMusic", "xvMusicInfo"]));
  });
});

// ── WU-2 supersede rule (review carry: delta fields replace base fields) ─────
// The boda delta adds `coupleNames` (→ event.protagonists) while the base still
// carries `celebrant` (→ event.protagonists + the A column). Rendering BOTH
// would drift A.celebrant vs C.protagonists; the delta field declares
// `replaces: "celebrant"` and `dropSupersededFields` hides the base field —
// the wizard renders only delta-appropriate fields (ADR-0008 invariant 5).

describe("dropSupersededFields — delta fields replace base fields", () => {
  it("preserves graph metadata when masking a superseded field", () => {
    const definition: EventFormDefinition = {
      sections: [{
        id: "event",
        label: "Evento",
        fields: [
          { id: "old", label: "Anterior", control: "text" },
          { id: "new", label: "Nueva", control: "text", replaces: "old" },
        ],
      }],
      graph: {
        version: 7,
        start: "event",
        review: "review",
        nodes: [
          { id: "event", sectionId: "event" },
          { id: "review", sectionId: "review", terminal: "revisar" },
        ],
        edges: [{ from: "event", to: "review", priority: 1 }],
      },
    };

    expect(dropSupersededFields(definition).graph).toEqual(definition.graph);
  });

  it("hides the base celebrant field for boda (coupleNames replaces it)", () => {
    const masked = dropSupersededFields(getEventFormDefinition("boda"));
    const ids = visibleIds(masked);
    expect(ids).not.toContain("celebrant");
    expect(ids).toContain("coupleNames");
    // The rest of the boda definition is untouched.
    expect(ids).toContain("date");
    expect(ids).toContain("ceremonyInfo");
  });

  it("leaves definitions without superseding deltas unchanged (unknown type → base)", () => {
    const def = getEventFormDefinition("otro");
    expect(dropSupersededFields(def)).toEqual(def);
    expect(dropSupersededFields(baseEventFormDefinition)).toEqual(baseEventFormDefinition);
  });

  it("never mutates the input definition", () => {
    const before = JSON.stringify(baseEventFormDefinition);
    dropSupersededFields(getEventFormDefinition("boda"));
    expect(JSON.stringify(baseEventFormDefinition)).toBe(before);
  });
});

// ── WU-3 trust-boundary canonicalization (review carry) ─────────────────────
// The transform precedence already resolves coupleNames ?? celebrant; the
// persisted `form_answers` must ALSO be canonical even when a client submits
// BOTH (e.g. a hostile or legacy caller). `dropSupersededAnswers` canonicalizes
// server-side — defense-in-depth so `form_answers` stores the canonical
// non-superseded tree (ADR-0008 invariant 1). PR-3 hardening (H2): when a
// submission carries ONLY the superseded base key (celebrant without
// coupleNames), the value is CONVERTED into the superseding delta key instead
// of discarded — strip-then-transform would drop the protagonist entirely and
// fall to the template default; the conversion matches the transform
// precedence `coupleNames ?? celebrant` (protagonists are a boda essential).

describe("dropSupersededAnswers — canonical tree at the trust boundary", () => {
  it("converts the superseded celebrant into coupleNames when coupleNames is absent", () => {
    // A hostile/legacy boda submission carrying ONLY the superseded base key:
    // the protagonist must survive (converted, not stripped) so the transform
    // precedence `coupleNames ?? celebrant` still resolves it.
    const canonical = dropSupersededAnswers("boda", {
      type: "boda",
      celebrant: "Ana y Luis", // superseded — converted, never discarded
      date: "2030-06-15",
      guestCount: "120",
    });
    expect(canonical).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      guestCount: "120",
    } satisfies AnswersTree);
  });

  it("strips the superseded celebrant from a boda tree carrying coupleNames", () => {
    const canonical = dropSupersededAnswers("boda", {
      type: "boda",
      celebrant: "Ana y Luis", // superseded by coupleNames — must not persist
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      guestCount: "120",
    });
    expect(canonical).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      guestCount: "120",
    } satisfies AnswersTree);
  });

  it("keeps a boda tree WITHOUT the superseded key untouched", () => {
    const answers = { type: "boda", coupleNames: "Ana y Luis", date: "2030-06-15" } satisfies AnswersTree;
    expect(dropSupersededAnswers("boda", answers)).toEqual(answers);
  });

  it("leaves non-boda trees unchanged (no superseding delta in scope)", () => {
    const answers = { type: "otro", celebrant: "Martín", date: "2030-06-15" } satisfies AnswersTree;
    expect(dropSupersededAnswers("otro", answers)).toEqual(answers);
  });

  it("leaves unknown-type trees unchanged (resolve to base, no delta)", () => {
    const answers = { type: "baby-shower", celebrant: "Martín" } satisfies AnswersTree;
    expect(dropSupersededAnswers("baby-shower", answers)).toEqual(answers);
  });

  it("never mutates the input tree and handles an empty tree", () => {
    const answers = { type: "boda", celebrant: "Ana y Luis", coupleNames: "Ana y Luis" } satisfies AnswersTree;
    const before = JSON.stringify(answers);
    dropSupersededAnswers("boda", answers);
    expect(JSON.stringify(answers)).toBe(before);
    expect(dropSupersededAnswers("boda", {})).toEqual({});
  });
});

describe("visibleFieldIds + pickVisibleAnswers — hidden fields never reach the tree", () => {
  it("lists the visible ids of a filtered definition", () => {
    const ids = visibleFieldIds(filterFormDefinition(getEventFormDefinition("otro"), ["rsvp"]));
    expect(ids).toContain("date");
    expect(ids).not.toContain("hosts");
    expect(ids).not.toContain("dressCode");
  });

  it("drops superseded + capability-hidden answers from a submitted tree", () => {
    // Wizard pipeline: supersede first, then capability filter — the visible
    // set is what the rendered section actually asked.
    const visible = visibleFieldIds(
      filterFormDefinition(dropSupersededFields(getEventFormDefinition("boda")), ["rsvp"]),
    );
    const values = pickVisibleAnswers(
      {
        celebrant: "Ana y Luis", // superseded for boda — must never land
        coupleNames: "Ana y Luis",
        hosts: "Familia", // capability-hidden (no hosts below rsvp) — must never land
        date: "2030-06-15",
      },
      visible,
    );
    expect(values).toEqual({ coupleNames: "Ana y Luis", date: "2030-06-15" } satisfies AnswersTree);
  });

  it("returns an empty tree when no visible field matches", () => {
    const visible: string[] = [];
    const values = pickVisibleAnswers({ celebrant: "Ana y Luis" }, visible);
    expect(values).toEqual({});
  });
});
