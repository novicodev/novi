import type {
  AnswersTree,
  BranchPredicate,
  EventFormDefinition,
  FormEdge,
  NavigationGraph,
  RouteResult,
} from "./types";

export type GraphFinding = {
  code: "missing_start" | "missing_review" | "duplicate_node" | "dangling_edge" | "duplicate_priority" | "invalid_predicate" | "cycle" | "dead_end";
  message: string;
  nodeId?: string;
};

function validPredicate(predicate: unknown): boolean {
  if (!predicate || typeof predicate !== "object" || Array.isArray(predicate)) return false;
  const keys = Object.keys(predicate);
  if (keys.length !== 1) return false;
  const operator = keys[0];
  const value = (predicate as Record<string, unknown>)[operator];
  if (operator === "equals") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const input = value as Record<string, unknown>;
    return typeof input.field === "string" &&
      (typeof input.value === "string" || typeof input.value === "boolean");
  }
  if (operator === "in") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const input = value as Record<string, unknown>;
    return typeof input.field === "string" && Array.isArray(input.values) &&
      input.values.every((item) => typeof item === "string" || typeof item === "boolean");
  }
  if (operator === "includes") {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const input = value as Record<string, unknown>;
    return typeof input.field === "string" && typeof input.value === "string";
  }
  if (operator === "all" || operator === "any") {
    return Array.isArray(value) && value.every(validPredicate);
  }
  return false;
}

export function validateNavigationGraph(graph: NavigationGraph): GraphFinding[] {
  const findings: GraphFinding[] = [];
  const ids = new Set<string>();
  for (const node of graph.nodes) {
    if (ids.has(node.id)) findings.push({ code: "duplicate_node", nodeId: node.id, message: `Duplicate node: ${node.id}` });
    ids.add(node.id);
  }
  if (!ids.has(graph.start)) findings.push({ code: "missing_start", message: `Missing start node: ${graph.start}` });
  if (!ids.has(graph.review)) findings.push({ code: "missing_review", message: `Missing review node: ${graph.review}` });

  const outgoing = new Map<string, FormEdge[]>();
  for (const edge of graph.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) {
      findings.push({ code: "dangling_edge", nodeId: edge.from, message: `Dangling edge: ${edge.from} → ${edge.to}` });
    }
    const edges = outgoing.get(edge.from) ?? [];
    if (edges.some((candidate) => candidate.priority === edge.priority)) {
      findings.push({ code: "duplicate_priority", nodeId: edge.from, message: `Duplicate priority at ${edge.from}: ${edge.priority}` });
    }
    if (edge.when && !validPredicate(edge.when)) {
      findings.push({ code: "invalid_predicate", nodeId: edge.from, message: `Invalid predicate at ${edge.from}` });
    }
    edges.push(edge);
    outgoing.set(edge.from, edges);
  }
  for (const node of graph.nodes) {
    if (node.id !== graph.review && (outgoing.get(node.id) ?? []).length === 0) {
      findings.push({ code: "dead_end", nodeId: node.id, message: `Dead-end node: ${node.id}` });
    }
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (nodeId: string) => {
    if (visiting.has(nodeId)) {
      findings.push({ code: "cycle", nodeId, message: `Cycle detected at ${nodeId}` });
      return;
    }
    if (visited.has(nodeId)) return;
    visiting.add(nodeId);
    for (const edge of outgoing.get(nodeId) ?? []) if (ids.has(edge.to)) visit(edge.to);
    visiting.delete(nodeId);
    visited.add(nodeId);
  };
  for (const node of graph.nodes) visit(node.id);
  const reachable = new Set<string>();
  const markReachable = (nodeId: string) => {
    if (reachable.has(nodeId)) return;
    reachable.add(nodeId);
    for (const edge of outgoing.get(nodeId) ?? []) if (ids.has(edge.to)) markReachable(edge.to);
  };
  if (ids.has(graph.start)) markReachable(graph.start);
  if (ids.has(graph.start) && !reachable.has(graph.review)) {
    findings.push({ code: "dead_end", nodeId: graph.review, message: "Review node is unreachable" });
  }
  return findings;
}

export function predicateMatches(predicate: BranchPredicate, answers: AnswersTree): boolean {
  if ("equals" in predicate) {
    const { field, value } = predicate.equals;
    return answers[field] === value;
  }
  if ("in" in predicate) {
    const { field, values } = predicate.in;
    return values.includes(answers[field] as never);
  }
  if ("includes" in predicate) {
    const { field, value } = predicate.includes, answer = answers[field];
    return typeof answer === "string" && answer.split("|").includes(value);
  }
  if ("all" in predicate) return predicate.all.every((item) => predicateMatches(item, answers));
  if ("any" in predicate) return predicate.any.some((item) => predicateMatches(item, answers));
  return false;
}

export function visibleFields<T extends { visibleWhen?: BranchPredicate }>(
  fields: readonly T[],
  answers: AnswersTree,
): T[] {
  return fields.filter((field) => !field.visibleWhen || predicateMatches(field.visibleWhen, answers));
}

function sortedEdges(edges: FormEdge[]): FormEdge[] {
  return [...edges].sort((left, right) => left.priority - right.priority);
}

function linearRoute(definition: EventFormDefinition, answers: AnswersTree): RouteResult {
  const path = definition.sections.map((section) => section.id);
  const reachableFieldIds = definition.sections.flatMap((section) => visibleFields(section.fields, answers).map((field) => field.id));
  return { path, current: path[0] ?? "", next: path[1] ?? null, previous: null, reachableFieldIds, terminal: false };
}

export function evaluateRoute(definition: EventFormDefinition, answers: AnswersTree): RouteResult {
  const graph = definition.graph;
  if (!graph || graph.edges.length === 0) return linearRoute(definition, answers);
  if (validateNavigationGraph(graph).length > 0) return linearRoute(definition, answers);
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const path: string[] = [];
  let current = graph.start;
  const seen = new Set<string>();
  while (!seen.has(current) && nodes.has(current) && path.length <= graph.nodes.length) {
    seen.add(current);
    path.push(current);
    if (current === graph.review) break;
    const edge = sortedEdges(graph.edges.filter((candidate) => candidate.from === current))
      .find((candidate) => !candidate.when || predicateMatches(candidate.when, answers));
    if (!edge) break;
    current = edge.to;
  }
  const sectionIds = new Set(path.map((id) => nodes.get(id)?.sectionId));
  const reachableFieldIds = definition.sections
    .filter((section) => sectionIds.has(section.id))
    .flatMap((section) => visibleFields(section.fields, answers).map((field) => field.id));
  return {
    path,
    current: path[0] ?? graph.start,
    next: path[1] ?? null,
    previous: null,
    reachableFieldIds,
    terminal: path.at(-1) === graph.review,
  };
}

export function sanitizeReachableAnswers(
  answers: Record<string, unknown>,
  reachableFieldIds: readonly string[],
): AnswersTree {
  const allowed = new Set(reachableFieldIds);
  const result: AnswersTree = {};
  for (const [key, value] of Object.entries(answers)) {
    if (allowed.has(key) && (typeof value === "string" || typeof value === "boolean")) result[key] = value;
  }
  return result;
}

export function clearAbandonedAnswers(
  answers: Record<string, unknown>,
  reachableFieldIds: readonly string[],
): string[] {
  const allowed = new Set(reachableFieldIds);
  return Object.keys(answers).filter((key) => !allowed.has(key));
}
