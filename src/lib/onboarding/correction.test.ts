import { describe, expect, it } from "vitest";
import {
  buildCorrectedEventState,
  derivedConfigSummary,
  migrateLegacyOnboardingAnswers,
  replaceSectionAnswers,
  resolveServerOnboardingAnswers,
  resolveProjectEventTemplateKey,
} from "./correction";
import { defaultConfig as basicDefaultConfig } from "@/invitations/legacy/templates/basic-event-v1/config";
import type { AnswersTree } from "./types";
import type { EventFormDefinition } from "./types";

/**
 * WU-3 admin correction (Slice 3 — design D8, invitation-editor R1.1/R1.2).
 *
 * RED→GREEN contract (task 3.3): `correctProjectEventAnswers` re-runs the SAME
 * pure transforms (answers → structured columns + derived invitation_config)
 * and updates atomically. The pure core `buildCorrectedEventState` is the
 * transform-only writer of the OUTPUT — the admin edits the INPUT, the system
 * re-derives the OUTPUT (ADR-0008 invariant 3; unidirectional deterministic
 * sync, never both blobs hand-edited). `resolveProjectEventTemplateKey`
 * resolves the template from `events.template` (RPC fix) with the join
 * fallback `projects.template_id → templates.definition_ref`.
 */

const basicDefault = basicDefaultConfig;

describe("replaceSectionAnswers", () => {
  it("removes cleared values and replaces only the submitted section", () => {
    expect(replaceSectionAnswers({
      persisted: { type: "xv", xvDisplayName: "Sofía", ceremonyVenue: "Parroquia", receptionVenue: "Casa" },
      submitted: { ceremonyVenue: "Catedral" },
      sectionFieldIds: ["ceremonyVenue", "ceremonyAddress"],
    })).toEqual({ type: "xv", xvDisplayName: "Sofía", ceremonyVenue: "Catedral", receptionVenue: "Casa" });
  });

  it("clears every field from a section when its authoritative snapshot is empty", () => {
    expect(replaceSectionAnswers({
      persisted: { type: "xv", hasReligiousCeremony: true, ceremonyVenue: "Parroquia" },
      submitted: {},
      sectionFieldIds: ["hasReligiousCeremony", "ceremonyVenue"],
    })).toEqual({ type: "xv" });
  });
});

describe("migrateLegacyOnboardingAnswers", () => {
  it("promotes the historic RSVP contact and preserves the text-adjustment intent", () => {
    expect(migrateLegacyOnboardingAnswers("xv", {
      xvRsvpContact: "+57 300 123 4567",
      xvCopyMode: "exact",
      xvSourceText: "Nos vemos pronto",
    })).toMatchObject({
      xvRsvpPhone: "+57 300 123 4567",
      xvTextMode: "have_text",
      xvWelcome: "Nos vemos pronto",
      xvTextAdjustment: "exact",
    });
  });
});

const branchingDefinition: EventFormDefinition = {
  sections: [
    { id: "event", label: "Evento", fields: [{ id: "kind", label: "Tipo", control: "select" }] },
    { id: "party", label: "Fiesta", fields: [{ id: "partySize", label: "Cantidad", control: "text" }] },
    { id: "ceremony", label: "Ceremonia", fields: [{ id: "ceremonyInfo", label: "Detalles", control: "textarea" }] },
  ],
  graph: {
    version: 7,
    start: "start",
    review: "review",
    nodes: [
      { id: "start", sectionId: "event" },
      { id: "party", sectionId: "party" },
      { id: "ceremony", sectionId: "ceremony" },
      { id: "review", sectionId: "revisar", terminal: "revisar" },
    ],
    edges: [
      { from: "start", to: "party", priority: 1, when: { equals: { field: "kind", value: "party" } } },
      { from: "start", to: "ceremony", priority: 2 },
      { from: "party", to: "review", priority: 1 },
      { from: "ceremony", to: "review", priority: 1 },
    ],
  },
};

describe("resolveServerOnboardingAnswers", () => {
  it("re-resolves from start and rejects a stale branch answer", () => {
    expect(() => resolveServerOnboardingAnswers({
      definition: branchingDefinition,
      answers: { kind: "party", partySize: "40", ceremonyInfo: "stale" },
    })).toThrow(/unreachable/i);
  });

  it("sanitizes a valid route and accepts old drafts without graph metadata", () => {
    const resolved = resolveServerOnboardingAnswers({
      definition: branchingDefinition,
      answers: { kind: "party", partySize: "40", definitionVersion: "old" },
      definitionVersion: 7,
    });
    expect(resolved.route.path).toEqual(["start", "party", "review"]);
    expect(resolved.answers).toEqual({ kind: "party", partySize: "40" });
  });

  it("rejects a client definition version that differs from the trusted graph", () => {
    expect(() => resolveServerOnboardingAnswers({
      definition: branchingDefinition,
      answers: { kind: "party", partySize: "40" },
      definitionVersion: 6,
    })).toThrow(/version/i);
  });

  it("rejects a client definition id that differs from the trusted definition", () => {
    expect(() => resolveServerOnboardingAnswers({
      definition: branchingDefinition,
      answers: { kind: "party", partySize: "40" },
      definitionId: "old-definition",
      trustedDefinitionId: "trusted-definition",
    })).toThrow(/definition id/i);
  });
});

describe("resolveProjectEventTemplateKey (events.template with join fallback)", () => {
  it("prefers events.template when it is a valid registry key", () => {
    expect(
      resolveProjectEventTemplateKey({
        eventTemplate: "editorial-calida-v1",
        projectTemplateRef: "basic-event-v1",
      }),
    ).toBe("editorial-calida-v1");
  });

  it("falls back to the project join ref when events.template is stale/unknown", () => {
    expect(
      resolveProjectEventTemplateKey({
        eventTemplate: "stale-template-key",
        projectTemplateRef: "editorial-calida-v1",
      }),
    ).toBe("editorial-calida-v1");
    expect(
      resolveProjectEventTemplateKey({
        eventTemplate: null,
        projectTemplateRef: "basic-event-v1",
      }),
    ).toBe("basic-event-v1");
  });

  it("returns null when neither key resolves (caller falls back to the default config)", () => {
    expect(
      resolveProjectEventTemplateKey({ eventTemplate: "bogus", projectTemplateRef: null }),
    ).toBeNull();
    expect(resolveProjectEventTemplateKey({ eventTemplate: null, projectTemplateRef: null })).toBeNull();
  });
});

describe("buildCorrectedEventState — unidirectional deterministic sync (D8)", () => {
  const identity = { name: "Ana Pérez", slug: "ana-perez-boda" };

  it("re-derives the state from corrected answers: form_answers updated AND config re-derived", () => {
    // Seeded event: guestCount 50, location "Salón A". Admin corrects to
    // guestCount 120 + location "Jardín" — the transform re-derives BOTH blobs.
    const state = buildCorrectedEventState({
      eventType: "boda",
      templateKey: "basic-event-v1",
      answers: {
        type: "boda",
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
        time: "19:30",
        location: "Jardín",
        guestCount: "120",
      },
      eventIdentity: identity,
    });

    expect(state.form_answers).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      time: "19:30",
      location: "Jardín",
      guestCount: "120",
    } satisfies AnswersTree);
    // Structured A columns carry the corrected essentials.
    expect(state.celebrant).toBeNull(); // boda: coupleNames is B-canonical
    expect(state.date).toBe("2030-06-15");
    expect(state.time).toBe("19:30");
    expect(state.location).toBe("Jardín");
    // C projection re-derived (NOT hand-edited): location + protagonists.
    expect(state.invitation_config.event.location).toBe("Jardín");
    expect(state.invitation_config.event.protagonists).toBe("Ana y Luis");
    // Absent answers keep the template default (hero.title untouched).
    expect(state.invitation_config.hero.title).toBe("");
  });

  it("strips superseded answers at the trust boundary (boda tree with celebrant + coupleNames)", () => {
    const state = buildCorrectedEventState({
      eventType: "boda",
      templateKey: "basic-event-v1",
      answers: {
        type: "boda",
        celebrant: "Ana y Luis", // superseded — must not persist
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
      } satisfies AnswersTree,
      eventIdentity: identity,
    });
    expect(state.form_answers).not.toHaveProperty("celebrant");
    expect(state.form_answers).toMatchObject({ coupleNames: "Ana y Luis" });
    expect(state.invitation_config.event.protagonists).toBe("Ana y Luis");
  });

  it("converts a celebrant-only boda tree into coupleNames (protagonists preserved at the trust boundary)", () => {
    // PR-3 hardening (H2): a submission carrying ONLY the superseded base key
    // must not lose the protagonist — the value is converted into coupleNames
    // (matches the transform precedence `coupleNames ?? celebrant`), so the
    // canonical persisted tree and the derived projection both carry it.
    const state = buildCorrectedEventState({
      eventType: "boda",
      templateKey: "basic-event-v1",
      answers: {
        type: "boda",
        celebrant: "Ana y Luis", // superseded — converted, never discarded
        date: "2030-06-15",
      } satisfies AnswersTree,
      eventIdentity: identity,
    });
    expect(state.form_answers).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
    } satisfies AnswersTree);
    expect(state.form_answers).not.toHaveProperty("celebrant");
    expect(state.celebrant).toBeNull(); // coupleNames is B-canonical for boda
    expect(state.invitation_config.event.protagonists).toBe("Ana y Luis");
  });

  it("degrades gracefully for pre-onboarding drafts with empty answers ('{}')", () => {
    const state = buildCorrectedEventState({
      eventType: "boda",
      templateKey: "basic-event-v1",
      answers: {} as AnswersTree,
      eventIdentity: identity,
    });
    expect(state.form_answers).toEqual({});
    // Derived config = template default + event identity hydrate (no crash).
    expect(state.invitation_config).toEqual({
      ...basicDefault,
      event: {
        ...basicDefault.event,
        name: "Ana Pérez",
        slug: "ana-perez-boda",
        type: "boda",
      },
    });
    expect(state.celebrant).toBeNull();
    expect(state.date).toBeNull();
  });

  it("upgrades persisted base answers when an XV draft predates the XV graph", () => {
    const state = buildCorrectedEventState({
      eventType: "xv",
      templateKey: "basic-event-v1",
      answers: {
        type: "xv",
        celebrant: "Catalina Valencia",
        date: "2026-10-03",
        time: "19:00",
        message: "Una noche para recordar",
        welcome: "Acompáñame a celebrar",
        celebrationInfo: "Recepción y baile",
      } satisfies AnswersTree,
      eventIdentity: { name: "XV Catalina", slug: "xv-catalina" },
    });

    expect(state.form_answers).toMatchObject({
      type: "xv",
      xvDisplayName: "Catalina Valencia",
      xvDate: "2026-10-03",
      receptionTime: "19:00",
      xvTextMode: "have_text",
      xvWelcome: "Acompáñame a celebrar\n\nUna noche para recordar\n\nRecepción y baile",
    });
    expect(state.form_answers).not.toHaveProperty("celebrant");
    expect(state.form_answers).not.toHaveProperty("date");
    expect(state.form_answers).not.toHaveProperty("time");
    expect(state.invitation_config.event.protagonists).toBe("Catalina Valencia");
    expect(state.invitation_config.event.date).toBe("2026-10-03");
    expect(state.invitation_config.event.time).toBe("19:00");
    expect(state.invitation_config.intro?.story).toBe(basicDefault.intro?.story);
    expect(state.invitation_config.hero?.subtitle).toBe(
      "Acompáñame a celebrar\n\nUna noche para recordar\n\nRecepción y baile",
    );
    expect(state.invitation_config.event.description).toBe(basicDefault.event.description);
  });

  it("keeps current XV answers when legacy and current ids coexist", () => {
    const state = buildCorrectedEventState({
      eventType: "xv",
      templateKey: "basic-event-v1",
      answers: {
        type: "xv",
        celebrant: "Nombre anterior",
        xvFullName: "Catalina Valencia Gutierrez",
        xvDisplayName: "Catalina",
        date: "2026-01-01",
        xvDate: "2026-10-03",
      } satisfies AnswersTree,
      eventIdentity: { name: "XV Catalina", slug: "xv-catalina" },
    });

    expect(state.form_answers).toMatchObject({
      xvDisplayName: "Catalina",
      xvDate: "2026-10-03",
    });
    expect(state.form_answers).not.toHaveProperty("xvFullName");
    expect(state.form_answers).not.toHaveProperty("celebrant");
    expect(state.form_answers).not.toHaveProperty("date");
  });

  it("upgrades the eventDate key created by the pre-onboarding request flow", () => {
    const state = buildCorrectedEventState({
      eventType: "xv",
      templateKey: "basic-event-v1",
      answers: { type: "xv", eventDate: "2027-02-20" } satisfies AnswersTree,
      eventIdentity: { name: "XV desde solicitud", slug: "xv-desde-solicitud" },
    });

    expect(state.form_answers).toMatchObject({ type: "xv", xvDate: "2027-02-20" });
    expect(state.form_answers).not.toHaveProperty("eventDate");
    expect(state.invitation_config.event.date).toBe("2027-02-20");
  });

  it("drops unknown stale keys while rebuilding an old draft", () => {
    const state = buildCorrectedEventState({
      eventType: "otro",
      templateKey: "basic-event-v1",
      answers: { type: "otro", celebrant: "Martín", staleBranchAnswer: "discard me" },
      eventIdentity: identity,
    });
    expect(state.form_answers).toEqual({ type: "otro", celebrant: "Martín" });
    expect(state.invitation_config.event.protagonists).toBe("Martín");
  });

  it("is hermetic: the same input yields byte-identical state (pure, deterministic)", () => {
    const answers = {
      type: "boda",
      coupleNames: "Ana y Luis",
      date: "2030-06-15",
      guestCount: "120",
      message: "Los esperamos",
    } satisfies AnswersTree;
    const a = buildCorrectedEventState({ eventType: "boda", templateKey: "basic-event-v1", answers, eventIdentity: identity });
    const b = buildCorrectedEventState({ eventType: "boda", templateKey: "basic-event-v1", answers, eventIdentity: identity });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it("falls back to the basic default config when no template key resolves", () => {
    const state = buildCorrectedEventState({
      eventType: "otro",
      templateKey: null,
      answers: { type: "otro", celebrant: "Martín", date: "2030-06-15" } satisfies AnswersTree,
      eventIdentity: identity,
    });
    expect(state.invitation_config.event.protagonists).toBe("Martín");
    expect(state.celebrant).toBe("Martín");
  });
});

describe("derivedConfigSummary — read-only derived display for the panel", () => {
  it("projects the transform's derived values into labeled rows", () => {
    const config = buildCorrectedEventState({
      eventType: "boda",
      templateKey: "basic-event-v1",
      answers: {
        type: "boda",
        coupleNames: "Ana y Luis",
        date: "2030-06-15",
        location: "Jardín",
        address: "Av. Siempre Viva 742",
        message: "Los esperamos",
        welcome: "Bienvenidos",
        rsvp: true,
      } satisfies AnswersTree,
      eventIdentity: { name: "Ana Pérez", slug: "ana-perez-boda" },
    }).invitation_config;

    const rows = derivedConfigSummary(config);
    const byLabel = new Map(rows.map((r) => [r.label, r.value]));
    expect(byLabel.get("Protagonistas")).toBe("Ana y Luis");
    expect(byLabel.get("Fecha")).toBe("2030-06-15");
    expect(byLabel.get("Lugar")).toBe("Jardín");
    expect(byLabel.get("Dirección")).toBe("Av. Siempre Viva 742");
    expect(byLabel.get("Mensaje")).toBe("Los esperamos");
    expect(byLabel.get("Bienvenida")).toBe("Bienvenidos");
    expect(byLabel.get("RSVP")).toBe(true);
  });

  it("renders null values as null (absent answers keep the template default)", () => {
    const config = buildCorrectedEventState({
      eventType: "otro",
      templateKey: "basic-event-v1",
      answers: { type: "otro", celebrant: "Martín" } satisfies AnswersTree,
      eventIdentity: { name: "Martín", slug: "martin-otro" },
    }).invitation_config;
    const rows = derivedConfigSummary(config);
    const byLabel = new Map(rows.map((r) => [r.label, r.value]));
    expect(byLabel.get("Fecha")).toBeNull();
    expect(byLabel.get("Hora")).toBeNull();
    expect(byLabel.get("Dirección")).toBeNull();
    expect(byLabel.get("Protagonistas")).toBe("Martín");
  });
});
