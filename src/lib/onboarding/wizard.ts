import { z } from "zod";
import type { AnswersTree, EventFormDefinition, EventType, FormField, RouteResult } from "./types";
import { evaluateRoute } from "./graph";
import { dropSupersededFields, filterFormDefinition } from "./filter";
import { getEventFormDefinition } from "./registry";
import { fieldSchema, requiredFieldSchema } from "./answersSchema";

/**
 * Wizard flow helpers (WU-2 — pure, DOM-free core of the public wizard).
 *
 * - Type-card vocabulary (design D1): 5 visual cards; `bautizo` is a VISUAL
 *   alias of `otro` (the DB enum has no bautizo; the base definition serves it).
 * - Conceptual unnumbered navigation (ADR-0008 #5): the step list is the UX
 *   contract — labels read "Tu evento" / "Información" / "Revisar", never
 *   "Paso N".
 * - `pickDefaultPackage`: design D3 — the mount default is the CHEAPEST
 *   package; its capabilities filter the visible fields from the start.
 * - `wizardDefinition`: the render pipeline — `getEventFormDefinition(type)`
 *   → `dropSupersededFields` (delta replaces base, e.g. coupleNames → celebrant)
 *   → `filterFormDefinition` (package capabilities). Fields hidden here never
 *   render and never block (public R2/R4).
 * - Validation (design D6): `required` is UX per section — enforced client-side
 *   with a manual `safeParse` (`validateSection`); the server schema stays
 *   permissive. `validateWizardTree` re-runs the per-section check over the
 *   STORED tree with the ACTUAL package right before create (public R5).
 */

// ── Type screen cards (design D1) ─────────────────────────────────────────

export type TypeCard = {
  /** Stable e2e anchor suffix: `type-card-{id}`. */
  id: string;
  label: string;
  eventType: EventType;
};

export const TYPE_CARDS: TypeCard[] = [
  { id: "boda", label: "Boda", eventType: "boda" },
  { id: "cumpleanos", label: "Cumpleaños", eventType: "cumpleanos" },
  { id: "xv", label: "XV años", eventType: "xv" },
  { id: "bautizo", label: "Bautizo", eventType: "otro" },
  { id: "otro", label: "Otro", eventType: "otro" },
];

/** Resolve a card id to its event type (unknown ids → null, never crash). */
export function eventTypeForCard(cardId: string): EventType | null {
  return TYPE_CARDS.find((card) => card.id === cardId)?.eventType ?? null;
}

// ── Conceptual unnumbered navigation (ADR-0008 #5) ─────────────────────────

export const WIZARD_STEPS = [
  { id: "tipo", label: "Tipo de evento" },
  { id: "tu-evento", label: "Tu evento" },
  { id: "informacion", label: "Información" },
  { id: "brief", label: "Estilo" },
  { id: "assets", label: "Fotos y archivos" },
  { id: "revisar", label: "Revisar" },
] as const;

export type WizardStepId = (typeof WIZARD_STEPS)[number]["id"];

// ── Package selection (design D3: mount default = cheapest) ────────────────

export type WizardPackage = {
  id: string;
  name: string;
  price: number | null;
  capabilities: string[];
};

/** Cheapest package by price; null-price rows sort last (never "cheapest"). */
export function pickDefaultPackage(packages: WizardPackage[]): WizardPackage | null {
  const sorted = [...packages].sort((a, b) => {
    const pa = a.price ?? Number.POSITIVE_INFINITY;
    const pb = b.price ?? Number.POSITIVE_INFINITY;
    return pa - pb;
  });
  return sorted[0] ?? null;
}

// ── Definition resolution for rendering (supersede → capability filter) ────

export function wizardDefinition(
  eventType: string,
  capabilities: readonly string[],
): EventFormDefinition {
  return filterFormDefinition(dropSupersededFields(getEventFormDefinition(eventType)), capabilities);
}

/** Resolve the route from trusted definition data; client metadata is never an input. */
export function evaluateWizardRoute(
  definition: EventFormDefinition,
  answers: AnswersTree,
): RouteResult {
  return evaluateRoute(definition, answers);
}

/** Translate graph node ids into the conceptual section ids used by screens/anchors. */
export function routeSectionIds(definition: EventFormDefinition, route: RouteResult): string[] {
  const nodes = new Map((definition.graph?.nodes ?? []).map((node) => [node.id, node.sectionId]));
  const ids = route.path.map((id) => nodes.get(id) ?? id);
  return [...new Set(ids)];
}

export type StagedAssetMeta = {
  id: string;
  name: string;
  size: number;
  type: string;
  objectUrl: string;
};

export type DraftSnapshot = {
  eventType: EventType | null;
  customer: { name: string; email: string; phone: string };
  packageId: string | null;
  templateId: string | null;
  answers: AnswersTree;
  definitionId?: string;
  definitionVersion?: number;
  visitedNodeIds?: string[];
  /** Brief de diseño — V2 content draft (PR2 linear-append). */
  briefAnswers?: Record<string, unknown>;
  briefDefinitionId?: string;
  briefDefinitionVersion?: number;
  /** Staged asset metadata — in-memory only, never localStorage truth. */
  stagedAssets?: StagedAssetMeta[];
};

export function draftStorageKey(definitionId: string, version: number): string {
  return `novi:onboarding:${definitionId}:v${version}`;
}

/** Parse old/new drafts defensively; route claims are deliberately not accepted. */
export function restoreDraft(raw: string): DraftSnapshot | null {
  try {
    const value = JSON.parse(raw) as Partial<DraftSnapshot> & { activePath?: unknown };
    if (!value || typeof value !== "object" || value.activePath !== undefined || !value.answers) return null;
    const customer = value.customer ?? { name: "", email: "", phone: "" };
    if (typeof customer.name !== "string" || typeof customer.email !== "string" || typeof customer.phone !== "string") return null;
    const answers = Object.fromEntries(Object.entries(value.answers).filter(([, answer]) => typeof answer === "string" || typeof answer === "boolean")) as AnswersTree;
    // Brief answers: keep only serializable primitives/arrays (staged binaries are never persisted)
    let briefAnswers: Record<string, unknown> | undefined;
    if (value.briefAnswers && typeof value.briefAnswers === "object" && !Array.isArray(value.briefAnswers)) {
      briefAnswers = value.briefAnswers as Record<string, unknown>;
    }
    // Staged assets are never treated as persisted truth — drop any with objectUrl
    const stagedAssets: StagedAssetMeta[] | undefined = Array.isArray((value as unknown as { stagedAssets?: unknown }).stagedAssets)
      ? ((value as unknown as { stagedAssets: unknown[] }).stagedAssets.filter((a) => {
          if (!a || typeof a !== "object") return false;
          const rec = a as Record<string, unknown>;
          // reject entries that carry a blob objectUrl — binaries are in-memory only
          if (typeof rec.objectUrl === "string" && rec.objectUrl.startsWith("blob:")) return false;
          return typeof rec.id === "string" && typeof rec.name === "string";
        }) as StagedAssetMeta[])
      : undefined;
    return {
      ...value,
      customer,
      answers,
      eventType: value.eventType ?? null,
      packageId: value.packageId ?? null,
      templateId: value.templateId ?? null,
      briefAnswers,
      briefDefinitionId: typeof value.briefDefinitionId === "string" ? value.briefDefinitionId : undefined,
      briefDefinitionVersion: typeof value.briefDefinitionVersion === "number" ? value.briefDefinitionVersion : undefined,
      stagedAssets,
    } as DraftSnapshot;
  } catch {
    return null;
  }
}

/** Build the list of conceptual step ids for the current definition + route. */
export function wizardRouteSteps(resolvedSectionIds: string[]): string[] {
  const eventSteps = resolvedSectionIds.filter((id) => id !== "tipo" && id !== "revisar");
  return ["tipo", ...eventSteps, "brief", "assets", "revisar"];
}

/** Map fine-grained DAG nodes onto the human-facing progress milestones. */
export function conceptualWizardStep(step: string): WizardStepId {
  if (["contact", "event-essentials", "event-logistics", "large-party", "intimate-party", "xv-essentials", "xv-ceremony-decision", "xv-ceremony", "xv-reception"].includes(step)) return "tu-evento";
  if (["content-story", "content-details", "xv-content", "xv-details", "xv-special"].includes(step)) return "informacion";
  return step as WizardStepId;
}

// ── Per-section required UX validation (manual safeParse, design D6) ────────

/** One validation finding: the field path + a user-facing message. */
export type SectionValidationIssue = { path: string; message: string };

/**
 * Per-section zod schema: required fields enforce presence (min-1 after
 * trim), optional fields stay permissive (empty "" passes). Built manually —
 * NO `@hookform/resolvers` dependency (design Testing Strategy).
 */
export function buildSectionSchema(fields: FormField[]): z.ZodType {
  const shape: Record<string, z.ZodType> = {};
  for (const field of fields) {
    shape[field.id] = field.required ? requiredFieldSchema(field) : fieldSchema(field);
  }
  return z.object(shape);
}

/** Run the per-section UX validation over raw form values. */
export function validateSection(
  fields: FormField[],
  values: Record<string, unknown>,
): SectionValidationIssue[] {
  const parsed = buildSectionSchema(fields).safeParse(values);
  if (parsed.success) return [];
  return parsed.error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

/**
 * Final validation re-run at submit (public R5): per-section required over
 * the STORED tree with the ACTUAL package's capabilities — a field hidden by
 * definition or capabilities never blocks. The server-side
 * `EventFormAnswersSchema` re-validation is the caller's second gate.
 */
export function validateWizardTree(
  eventType: string,
  capabilities: readonly string[],
  answers: AnswersTree,
): SectionValidationIssue[] {
  const def = wizardDefinition(eventType, capabilities);
  const route = evaluateRoute(def, answers);
  const reachableSections = new Set(
    route.path.map((nodeId) => def.graph?.nodes.find((node) => node.id === nodeId)?.sectionId ?? nodeId),
  );
  const issues: SectionValidationIssue[] = [];
  for (const section of def.sections) {
    if (!reachableSections.has(section.id)) continue;
    for (const issue of validateSection(section.fields, answers)) {
      issues.push({ path: `${section.id}.${issue.path}`, message: issue.message });
    }
  }
  return issues;
}
