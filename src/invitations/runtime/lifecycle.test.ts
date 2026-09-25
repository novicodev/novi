import { describe, expect, it } from "vitest";
import { InvitationConfigV1DraftSchema } from "./invitationConfigV1";
import {
  fingerprintInvitationConfigDraft,
  isSameInvitationConfigCandidate,
  resolveRuntimeLifecycleState,
} from "./lifecycle";

const sha = "a".repeat(64);

function draft(capturedAt = "2026-09-25T04:00:00.000Z") {
  return InvitationConfigV1DraftSchema.parse({
    schemaVersion: 1,
    release: { implementationKey: "shared-runtime", version: 1 },
    provenance: {
      source: "event-form-answers",
      sourceRevision: 1,
      capturedAt,
      sources: {
        facts: { fingerprint: sha },
        brief: { revision: 2, fingerprint: sha },
        entitlements: { fingerprint: sha },
        assets: { count: 0, fingerprint: sha },
      },
    },
    publicFacts: {
      event: {
        slug: "ana-xv",
        name: "XV de Ana",
        type: "xv",
        startsAt: "2027-02-20T19:00:00-05:00",
        timeZone: "America/Bogota",
        venue: { name: "Casa Loma", address: "Calle 1" },
      },
    },
    content: {
      hero: { title: "XV de Ana", protagonist: "Ana", venueLabel: "Casa Loma" },
      invitation: { paragraphs: [], signature: "Ana" },
      moments: [{ kind: "event", date: "2027-02-20", time: "19:00", venue: { name: "Casa Loma", address: "Calle 1" } }],
      details: {},
      footer: null,
    },
    design: {
      plan: { key: "garden-ceremony", revision: 1 },
      composition: {
        layoutKey: "garden-editorial",
        variants: { hero: "full-bleed", details: "timeline", rsvp: "cta" },
        heroFocalPoint: "right",
      },
      theme: { colorPalette: "sage-rose", typography: "serif-script" },
      decorations: [],
    },
    capabilities: {},
    assets: [],
  });
}

describe("InvitationConfigV1 lifecycle", () => {
  it("treats capture time as operational while comparing fresh candidates", () => {
    expect(isSameInvitationConfigCandidate(draft(), draft("2026-09-25T04:05:00.000Z"))).toBe(true);
    expect(isSameInvitationConfigCandidate(draft(), {
      ...draft(),
      publicFacts: { event: { ...draft().publicFacts.event, name: "XV de Elena" } },
    })).toBe(false);
  });

  it("distinguishes generated, approved, stale, and published", () => {
    const value = draft();
    const fingerprint = fingerprintInvitationConfigDraft(value);
    const base = {
      draft: value,
      draftFingerprint: fingerprint,
      draftStale: false,
      approvedFingerprint: null,
      publishedFingerprint: null,
      publishedRuntime: null,
      eventStatus: "draft",
    };

    expect(resolveRuntimeLifecycleState(base)).toBe("generated");
    expect(resolveRuntimeLifecycleState({ ...base, approvedFingerprint: fingerprint })).toBe("approved");
    expect(resolveRuntimeLifecycleState({ ...base, draftStale: true })).toBe("stale");
    expect(resolveRuntimeLifecycleState({ ...base, draftFingerprint: "b".repeat(64) })).toBe("stale");

    const published = { ...value, assets: [] };
    expect(resolveRuntimeLifecycleState({
      ...base,
      approvedFingerprint: fingerprint,
      publishedFingerprint: fingerprint,
      publishedRuntime: published,
      eventStatus: "published",
    })).toBe("published");
  });
});
