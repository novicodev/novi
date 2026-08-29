import { CAPABILITY_IDS } from "./types";
import type { EventFormDefinition, FormSection } from "./types";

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