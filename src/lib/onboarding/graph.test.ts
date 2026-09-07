import { describe, expect, it } from "vitest";
import {
  clearAbandonedAnswers,
  evaluateRoute,
  sanitizeReachableAnswers,
  validateNavigationGraph,
} from "./graph";
import type { EventFormDefinition, NavigationGraph } from "./types";

const graph: NavigationGraph = {
  version: 1,
  start: "type",
  review: "revisar",
  nodes: [
    { id: "type", sectionId: "event" },
    { id: "boda", sectionId: "boda" },
    { id: "other", sectionId: "other" },
    { id: "revisar", sectionId: "review", terminal: "revisar" },
  ],
  edges: [
    { from: "type", to: "boda", priority: 1, when: { equals: { field: "type", value: "boda" } } },
    { from: "type", to: "other", priority: 2 },
    { from: "boda", to: "revisar", priority: 1 },
    { from: "other", to: "revisar", priority: 1 },
  ],
};

const definition: EventFormDefinition = {
  sections: [
    { id: "event", label: "Evento", fields: [{ id: "type", label: "Tipo", control: "text" }] },
    { id: "boda", label: "Boda", fields: [{ id: "coupleNames", label: "Pareja", control: "text" }] },
    { id: "other", label: "Otro", fields: [{ id: "description", label: "Detalle", control: "text" }] },
    { id: "review", label: "Revisar", fields: [] },
  ],
  graph,
};

describe("validateNavigationGraph", () => {
  it("accepts a closed ordered DAG and rejects unsafe predicates", () => {
    expect(validateNavigationGraph(graph)).toEqual([]);
    expect(
      validateNavigationGraph({
        ...graph,
        edges: [{ from: "type", to: "boda", priority: 1, when: { eval: "answers.type" } as never }],
      }).map((finding) => finding.code),
    ).toContain("invalid_predicate");
  });

  it("reports missing, dangling, duplicate-priority, cycle, and dead-end findings", () => {
    const invalid: NavigationGraph = {
      ...graph,
      start: "missing",
      edges: [
        { from: "type", to: "ghost", priority: 1 },
        { from: "type", to: "other", priority: 1 },
        { from: "other", to: "type", priority: 1 },
      ],
    };
    const codes = validateNavigationGraph(invalid).map((finding) => finding.code);
    expect(codes).toEqual(expect.arrayContaining(["missing_start", "dangling_edge", "duplicate_priority", "cycle", "dead_end"]));
  });
});

describe("evaluateRoute", () => {
  it("selects the first matching edge and returns reachable fields", () => {
    expect(evaluateRoute(definition, { type: "boda" })).toEqual({
      path: ["type", "boda", "revisar"],
      current: "type",
      next: "boda",
      previous: null,
      reachableFieldIds: ["type", "coupleNames"],
      terminal: true,
    });
  });

  it("falls back to linear sections when no graph is configured", () => {
    const linear = { sections: definition.sections.slice(0, 3) };
    expect(evaluateRoute(linear, {})).toMatchObject({
      path: ["event", "boda", "other"],
      next: "boda",
      reachableFieldIds: ["type", "coupleNames", "description"],
      terminal: false,
    });
  });

  it("excludes answer-hidden fields from the reachable persistence set", () => {
    const conditional: EventFormDefinition = {
      sections: [{
        id: "event",
        label: "Evento",
        fields: [
          { id: "hasCeremony", label: "Ceremonia", control: "toggle" },
          { id: "ceremonyVenue", label: "Lugar", control: "text", visibleWhen: { equals: { field: "hasCeremony", value: true } } },
        ],
      }],
    };
    expect(evaluateRoute(conditional, { hasCeremony: false }).reachableFieldIds).toEqual(["hasCeremony"]);
    expect(evaluateRoute(conditional, { hasCeremony: true }).reachableFieldIds).toEqual(["hasCeremony", "ceremonyVenue"]);
  });
});

describe("reachable answer cleanup", () => {
  it("keeps only reachable canonical answers and identifies abandoned fields", () => {
    const answers = { type: "boda", coupleNames: "Ana y Luis", description: "stale" } as const;
    expect(sanitizeReachableAnswers(answers, ["type", "coupleNames"])).toEqual({
      type: "boda",
      coupleNames: "Ana y Luis",
    });
    expect(clearAbandonedAnswers(answers, ["type", "coupleNames"])).toEqual(["description"]);
  });
});
