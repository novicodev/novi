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
    fields: section.fields.filter((field) => !field.capability || effective.has(field.capability)),
  }));

  return { sections };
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

  return { sections };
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
 * strip superseded BASE answers from a submitted tree so the persisted
 * `form_answers` is canonical even when a client submits both a delta key and
 * the base key it replaces (e.g. boda with `celebrant` AND `coupleNames`).
 * The transform precedence already resolves `coupleNames ?? celebrant` — this
 * is defense-in-depth so the stored tree never carries the superseded key
 * (ADR-0008 invariant 1: form_answers = canonical representation). Pure: the
 * input tree is never mutated; trees for types without a superseding delta
 * (and unknown types, which resolve to the base) are returned unchanged.
 */
export function dropSupersededAnswers(eventType: string, answers: AnswersTree): AnswersTree {
  // The replaced set comes from the definition AFTER supersede masking: the
  // surviving delta fields still declare `replaces`, naming the base fields
  // that must not persist.
  const masked = dropSupersededFields(getEventFormDefinition(eventType));
  const replaced = new Set<string>();
  for (const section of masked.sections) {
    for (const field of section.fields) {
      if (field.replaces) replaced.add(field.replaces);
    }
  }
  if (replaced.size === 0) return answers;

  const out: AnswersTree = {};
  for (const [key, value] of Object.entries(answers)) {
    if (!replaced.has(key)) out[key] = value;
  }
  return out;
}