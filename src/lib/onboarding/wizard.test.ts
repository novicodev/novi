import { describe, expect, it } from "vitest";
import {
  buildSectionSchema,
  eventTypeForCard,
  pickDefaultPackage,
  TYPE_CARDS,
  validateSection,
  validateWizardTree,
  wizardDefinition,
  WIZARD_STEPS,
  evaluateWizardRoute,
  routeSectionIds,
  draftStorageKey,
  restoreDraft,
} from "./wizard";
import { normalizeAnswers } from "./transforms";
import type { FormField } from "./types";

/**
 * Wizard flow helpers (WU-2, tasks 2.3/2.4/2.5/2.6 — public R1/R2/R5).
 *
 * Pure, DOM-free core of the wizard: the type-card vocabulary (D1 — Bautizo is
 * a visual alias of `otro`), the conceptual unnumbered step list (ADR-0008 #5),
 * the cheapest-package default (D3), the definition pipeline (supersede →
 * capability filter) and the per-section / final validation (D6 — `required`
 * is UX per section, enforced client-side via manual `safeParse`; hidden
 * fields never block).
 */

describe("type cards (D1)", () => {
  it("offers exactly the five visual cards with stable e2e ids", () => {
    expect(TYPE_CARDS.map((c) => c.id)).toEqual([
      "boda",
      "cumpleanos",
      "xv",
      "bautizo",
      "otro",
    ]);
    expect(TYPE_CARDS.map((c) => c.label)).toEqual([
      "Boda",
      "Cumpleaños",
      "XV años",
      "Bautizo",
      "Otro",
    ]);
  });

  it("maps Bautizo to the `otro` event type (visual alias, D1)", () => {
    expect(eventTypeForCard("bautizo")).toBe("otro");
    expect(eventTypeForCard("boda")).toBe("boda");
    expect(eventTypeForCard("cumpleanos")).toBe("cumpleanos");
    expect(eventTypeForCard("xv")).toBe("xv");
    expect(eventTypeForCard("otro")).toBe("otro");
  });

  it("returns null for an unknown card id", () => {
    expect(eventTypeForCard("baby-shower")).toBeNull();
  });
});

describe("conceptual unnumbered navigation (ADR-0008 #5)", () => {
  it("exposes the customer-facing onboarding milestones", () => {
    expect(WIZARD_STEPS.map((s) => s.label)).toEqual([
      "Tipo de evento",
      "Tu evento",
      "Información",
      "Estilo",
      "Fotos y archivos",
      "Revisar",
    ]);
  });

  it("never surfaces internal step numbering as user-facing copy", () => {
    for (const step of WIZARD_STEPS) {
      expect(step.label).not.toMatch(/paso|step/i);
    }
  });
});

describe("pickDefaultPackage (D3 — cheapest at mount)", () => {
  const pkg = (id: string, price: number | null) => ({ id, name: id, price, capabilities: [] });

  it("picks the cheapest package by price", () => {
    const packages = [pkg("premium", 399000), pkg("basico", 149000), pkg("pro", 249000)];
    expect(pickDefaultPackage(packages)?.id).toBe("basico");
  });

  it("sorts null-price packages last (unknown price is never cheapest)", () => {
    const packages = [pkg("premium", 399000), pkg("sin-precio", null), pkg("basico", 149000)];
    expect(pickDefaultPackage(packages)?.id).toBe("basico");
  });

  it("returns null for an empty list", () => {
    expect(pickDefaultPackage([])).toBeNull();
  });
});

describe("wizardDefinition (supersede → capability filter pipeline)", () => {
  it("resolves boda under rsvp-only: coupleNames visible, celebrant + hosts hidden", () => {
    const def = wizardDefinition("boda", ["rsvp"]);
    const ids = def.sections.flatMap((s) => s.fields.map((f) => f.id));
    expect(ids).toContain("coupleNames");
    expect(ids).not.toContain("celebrant");
    expect(ids).not.toContain("hosts");
    expect(ids).toContain("date");
  });

  it("resolves non-boda types with the base celebrant field", () => {
    const def = wizardDefinition("otro", []);
    const ids = def.sections.flatMap((s) => s.fields.map((f) => f.id));
    expect(ids).toContain("celebrant");
    expect(ids).not.toContain("coupleNames");
    expect(ids).not.toContain("hosts");
  });
});

describe("validateSection — per-section required UX (D6, manual safeParse)", () => {
  const requiredText: FormField = { id: "celebrant", label: "Celebrante", control: "text", required: true };
  const requiredDate: FormField = { id: "date", label: "Fecha", control: "date", required: true };
  const optionalText: FormField = { id: "welcome", label: "Bienvenida", control: "text" };

  it("flags a missing required field with a friendly message", () => {
    const issues = validateSection([requiredText, optionalText], { welcome: "Hola" });
    expect(issues.map((i) => i.path)).toEqual(["celebrant"]);
    expect(issues[0].message).toMatch(/obligatorio/i);
  });

  it("rejects an empty-string required field but accepts an empty optional one", () => {
    expect(validateSection([requiredText], { celebrant: "   " })).toHaveLength(1);
    expect(validateSection([optionalText], { welcome: "" })).toEqual([]);
  });

  it("accepts a fully valid section", () => {
    expect(
      validateSection([requiredText, requiredDate], { celebrant: "Ana y Luis", date: "2030-06-15" }),
    ).toEqual([]);
  });

  it("does not flag an empty OPTIONAL regex-controlled field as invalid (RHF submits '')", () => {
    // Regression (WU-2 e2e catch): unfilled optional inputs submit "" from
    // react-hook-form. The wizard normalizes form values BEFORE validating
    // (empty strings dropped — same semantics as the server-side transform),
    // so an empty optional `time` must never reach the permissive regex
    // schema and report "Hora inválida".
    const optionalTime: FormField = { id: "time", label: "Hora", control: "time" };
    const normalized = normalizeAnswers({ time: "" });
    expect(validateSection([optionalTime], normalized)).toEqual([]);
  });

  it("builds a reusable zod schema (manual safeParse target)", () => {
    const schema = buildSectionSchema([requiredText, optionalText]);
    expect(schema.safeParse({ celebrant: "Ana y Luis" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ celebrant: "Ana y Luis", welcome: "" }).success).toBe(true);
  });
});

describe("validateWizardTree — final validation re-runs before create (R5)", () => {
  it("requires the visible required fields of the ACTUAL definition", () => {
    // Boda: coupleNames is REQUIRED (WU-3 user decision — protagonists are a
    // boda essential) and supersedes the base celebrant; date is required. A
    // boda tree without protagonists must fail validation.
    expect(validateWizardTree("boda", ["rsvp"], { date: "2030-06-15" }).map((i) => i.path)).toEqual([
      "event-essentials.coupleNames",
    ]);
    expect(validateWizardTree("boda", ["rsvp"], {}).map((i) => i.path)).toEqual([
      "event-essentials.date",
      "event-essentials.coupleNames",
    ]);
  });

  it("rejects a boda tree without protagonists with a required message", () => {
    const issues = validateWizardTree("boda", [], { date: "2030-06-15" });
    expect(issues.map((i) => i.path)).toContain("event-essentials.coupleNames");
    const coupleIssue = issues.find((i) => i.path === "event-essentials.coupleNames");
    expect(coupleIssue?.message).toMatch(/obligatorio/i);
    // …and a boda WITH coupleNames passes (required composes with the
    // optional-fields-never-block rule — coupleNames is ungated, so it is
    // ALWAYS required for boda, unlike package-gated fields).
    expect(validateWizardTree("boda", [], { date: "2030-06-15", coupleNames: "Ana y Luis" })).toEqual([]);
  });

  it("requires the base celebrant for non-boda types", () => {
    const issues = validateWizardTree("otro", [], {});
    expect(issues.map((i) => i.path)).toEqual(["event-essentials.celebrant", "event-essentials.date"]);
  });

  it("ignores hidden fields entirely (capability-hidden hosts never blocks)", () => {
    // Básico package (rsvp only): hosts hidden → a tree without hosts is valid.
    const issues = validateWizardTree("boda", ["rsvp"], { date: "2030-06-15", coupleNames: "Ana y Luis" });
    expect(issues).toEqual([]);
  });

  it("does not require unreachable XV ceremony fields when ceremony is disabled", () => {
    const issues = validateWizardTree("xv", [], {
      xvFullName: "Samanta Higuita Marín",
      xvDisplayName: "Samanta",
      xvDate: "2026-11-27",
      hasReligiousCeremony: "no",
      receptionVenue: "Argento Cristal",
      receptionAddress: "Cra. 81 #34A-137, Laureles, Medellín",
      receptionTime: "19:00",
      xvCopyMode: "novi_proposes",
    });

    expect(issues).toEqual([]);
  });
});

describe("resolved wizard navigation and draft compatibility", () => {
  const branching = {
    sections: [
      { id: "event", label: "Tu evento", fields: [{ id: "kind", label: "Tipo", control: "text" as const }] },
      { id: "party", label: "Celebración", fields: [{ id: "partySize", label: "Invitados", control: "text" as const }] },
      { id: "content", label: "Información", fields: [{ id: "message", label: "Mensaje", control: "text" as const }] },
    ],
    graph: {
      version: 1, start: "start", review: "review",
      nodes: [
        { id: "start", sectionId: "event" },
        { id: "party-node", sectionId: "party" },
        { id: "content-node", sectionId: "content" },
        { id: "review", sectionId: "revisar", terminal: "revisar" as const },
      ],
      edges: [
        { from: "start", to: "party-node", priority: 1, when: { equals: { field: "kind", value: "party" } } },
        { from: "start", to: "content-node", priority: 2 },
        { from: "party-node", to: "content-node", priority: 1 },
        { from: "content-node", to: "review", priority: 1 },
      ],
    },
  };

  it("maps a resolved graph to conceptual section anchors and preserves rejoin", () => {
    const route = evaluateWizardRoute(branching, { kind: "party", partySize: "40" });
    expect(route.path).toEqual(["start", "party-node", "content-node", "review"]);
    expect(routeSectionIds(branching, route)).toEqual(["event", "party", "content", "revisar"]);
  });

  it("resolves the registered boda route for both branch choices and rejoins", () => {
    const definition = wizardDefinition("boda", ["rsvp"]);
    const large = evaluateWizardRoute(definition, { guestCount: "120" });
    const intimate = evaluateWizardRoute(definition, { guestCount: "20" });

    expect(large.path).toEqual(["contact", "essentials", "logistics", "large-party", "story", "details", "review"]);
    expect(large.reachableFieldIds).toContain("largePartyNotes");
    expect(large.reachableFieldIds).not.toContain("intimatePartyNotes");
    expect(intimate.path).toEqual(["contact", "essentials", "logistics", "intimate-party", "story", "details", "review"]);
    expect(intimate.reachableFieldIds).toContain("intimatePartyNotes");
    expect(intimate.reachableFieldIds).not.toContain("largePartyNotes");
  });

  it("uses a stable namespaced draft key and falls back for old or invalid drafts", () => {
    expect(draftStorageKey("event-form", 2)).toBe("novi:onboarding:event-form:v2");
    expect(restoreDraft('{"answers":{"kind":"party"}}')).toMatchObject({ answers: { kind: "party" } });
    expect(restoreDraft("not-json")).toBeNull();
    expect(restoreDraft('{"activePath":["forged"]}')).toBeNull();
  });
});
