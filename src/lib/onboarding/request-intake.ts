import { CONTENT_INPUT_IDS } from "@/lib/commercial/entitlements";
import { EventFormAnswersSchema } from "./answersSchema";
import { productionDefinition, validateProductionAnswers } from "./production";
import type { AnswersTree } from "./types";

// Pre-contract capture accepts base facts only. Requested addons are never
// passed to resolveCommercialAccess or used as onboarding capabilities.
export const REQUEST_INTAKE_INPUTS = [...CONTENT_INPUT_IDS];
export function mergeRequestIntakeSection(eventType: string, persisted: AnswersTree, sectionId: string, submitted: Record<string, unknown>) {
  const section = productionDefinition(eventType, REQUEST_INTAKE_INPUTS).sections.find((item) => item.id === sectionId);
  if (!section) throw new Error("Invalid section");
  const allowed = new Set(section.fields.map((field) => field.id));
  if (Object.keys(submitted).some((id) => !allowed.has(id))) throw new Error("Invalid fields");
  const parsed = EventFormAnswersSchema.parse(submitted);
  const next = { ...persisted };
  // Preserve inactive saved values; capability/selection changes never erase
  // client content. Explicit edits overwrite only submitted fields.
  return { ...next, ...parsed, type: eventType } as AnswersTree;
}
export function requestIntakeIssues(eventType: string, answers: AnswersTree) {
  return validateProductionAnswers(eventType, REQUEST_INTAKE_INPUTS, answers);
}
