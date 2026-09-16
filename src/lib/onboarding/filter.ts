import { CAPABILITY_IDS } from "./types";
import type { AnswersTree, EventFormDefinition, FormSection } from "./types";
import { getEventFormDefinition } from "./registry";

/**
 * Capability filter (R2 / package-catalog delta, design D4).
 *
 * Pure: gated fields whose capability is present in `packages.capabilities`
 * stay visible; gated fields whose capability is absent disappear; ungated
 * fields always stay. The capability contract is validated against the
 * CAPABILITY_IDS vocabulary — IDs outside it are ignored deterministically
 * (they can never gate anything and never crash the form). `features` is copy
 * display and is NEVER consulted here. All packages share the same definition;
 * only the filtered views differ.
 */

const KNOWN_CAPABILITIES = new Set<string>(CAPABILITY_IDS);

/**
 * Deterministically narrow a definition to the fields a package's
 * capabilities allow. Returns a NEW definition — the input is never mutated.
 */
export function filterFormDefinition(
  def: EventFormDefinition,
  capabilities: readonly string[],
): EventFormDefinition {
  // Unknown IDs are ignored deterministically: they can never gate a field
  // (fields only carry known authored capabilities), so drop them up front.
  const effective = new Set(capabilities.filter((c) => KNOWN_CAPABILITIES.has(c)));

  const sections: FormSection[] = def.sections.map((section) => ({
    ...section,
    fields: section.fields
      .filter((field) => !field.capability || effective.has(field.capability))
      .map((field) => ({
        ...field,
        options: field.options?.filter((option) => !option.capability || effective.has(option.capability)),
      })),
  }));

  return def.graph ? { sections, graph: def.graph } : { sections };
}

/** Resolve the registry definition in the same order used by the evaluator. */
export function resolveFormDefinition(eventType: string, capabilities: readonly string[]): EventFormDefinition {
  return filterFormDefinition(dropSupersededFields(getEventFormDefinition(eventType)), capabilities);
}

/**
 * Hide base fields that a delta field supersedes (WU-2 review carry). A field
 * whose id is named by any other field's `replaces` is removed from the
 * definition — e.g. boda's `coupleNames` replaces base `celebrant`, so the
 * wizard renders only the delta-appropriate field. Pure: the input is never
 * mutated; definitions without superseding deltas are returned unchanged.
 */
export function dropSupersededFields(def: EventFormDefinition): EventFormDefinition {
  const replaced = new Set<string>();
  for (const section of def.sections) {
    for (const field of section.fields) {
      if (field.replaces) replaced.add(field.replaces);
    }
  }
  if (replaced.size === 0) return def;

  const sections: FormSection[] = def.sections.map((section) => ({
    ...section,
    fields: section.fields.filter((field) => !replaced.has(field.id)),
  }));

  return def.graph ? { sections, graph: def.graph } : { sections };
}

/** Every field id a definition exposes (the rendered question set). */
export function visibleFieldIds(def: EventFormDefinition): string[] {
  return def.sections.flatMap((s) => s.fields.map((f) => f.id));
}

/**
 * Narrow a values map to the visible field ids — the submit-side guarantee
 * that a field hidden by definition or capabilities NEVER appears in the
 * submitted answers tree (public spec R4 / ADR-0008 invariant 5). Accepts raw
 * form values (unknown leaves) and keeps only string/boolean answers.
 */
export function pickVisibleAnswers(
  values: Record<string, unknown>,
  visibleIds: readonly string[],
): AnswersTree {
  const visible = new Set(visibleIds);
  const out: AnswersTree = {};
  for (const [key, value] of Object.entries(values)) {
    if (visible.has(key) && (typeof value === "string" || typeof value === "boolean")) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Canonicalize an answers tree at the TRUST BOUNDARY (WU-3 review carry):
 * a superseded BASE answer must not persist next to the delta answer that
 * replaces it — e.g. boda with `coupleNames` AND `celebrant` keeps only
 * `coupleNames` (the transform precedence already resolves
 * `coupleNames ?? celebrant`; this is defense-in-depth so the stored tree
 * never carries the superseded key — ADR-0008 invariant 1). PR-3 hardening
 * (H2): when a submission carries ONLY the superseded base key, its value is
 * CONVERTED into the superseding delta key instead of discarded — strip-then-
 * transform would drop the protagonist entirely and fall to the template
 * default; the conversion matches the transform precedence while keeping the
 * persisted tree canonical. Pure: the input tree is never mutated; trees for
 * types without a superseding delta (and unknown types, which resolve to the
 * base) are returned unchanged.
 */
export function dropSupersededAnswers(eventType: string, answers: AnswersTree): AnswersTree {
  // The replaced set comes from the definition AFTER supersede masking: the
  // surviving delta fields still declare `replaces`, naming the base fields
  // that must not persist. Map them to their superseding field id (e.g.
  // `celebrant` → `coupleNames` for boda).
  const masked = dropSupersededFields(getEventFormDefinition(eventType));
  const supersededBy = new Map<string, string>();
  for (const section of masked.sections) {
    for (const field of section.fields) {
      if (field.replaces) supersededBy.set(field.replaces, field.id);
    }
  }
  if (supersededBy.size === 0) return answers;

  const out: AnswersTree = {};
  for (const [key, value] of Object.entries(answers)) {
    const superseding = supersededBy.get(key);
    if (!superseding) {
      out[key] = value;
      continue;
    }
    // The key is a superseded BASE answer. If the superseding delta key is
    // ABSENT, CONVERT the value into it (protagonists survive, matching the
    // transform precedence `coupleNames ?? celebrant`); if BOTH are present
    // the delta value wins and the superseded key is dropped.
    if (!Object.prototype.hasOwnProperty.call(answers, superseding)) {
      out[superseding] = value;
    }
  }
  return out;
}
