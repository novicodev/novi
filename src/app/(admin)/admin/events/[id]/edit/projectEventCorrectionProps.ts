import type { ComponentProps } from "react";
import { buildCorrectedEventState, resolveProjectEventTemplateKey } from "@/lib/onboarding/correction";
import { resolveFormDefinition } from "@/lib/onboarding/filter";
import { evaluateRoute } from "@/lib/onboarding/graph";
import type { AnswersTree } from "@/lib/onboarding/types";
import type { ProjectEventCorrection } from "./ProjectEventCorrection";

export type ProjectEventCorrectionProps = ComponentProps<typeof ProjectEventCorrection>;

/** Columns read from `events` (with the project template join) for a project event. */
export const PROJECT_EVENT_CORRECTION_SELECT =
  "id, slug, name, template, type, form_answers, project_id, projects(template_id, templates(definition_ref))";

export type ProjectEventCorrectionRow = {
  id: string;
  slug: string;
  name: string;
  template: string | null;
  type: string | null;
  form_answers: unknown;
  projects: unknown;
};

export type ProjectEventCommercialAccess = {
  onboardingCapabilities: string[];
  production: boolean;
  catalogDesignId: string | null;
};

/**
 * WU-3 admin correction surface (design D8): the admin corrects the INPUT
 * (form_answers) and the system re-derives invitation_config with the same
 * pure transforms. Shared by /admin/events/[id]/edit and the Datos y fotos tab
 * of the order page (#375) so both give the same result.
 */
export function buildProjectEventCorrectionProps(
  event: ProjectEventCorrectionRow,
  commercial: ProjectEventCommercialAccess,
): ProjectEventCorrectionProps {
  const eventType = event.type ?? "otro";
  // Template: events.template (RPC v2 fix) with the join fallback for
  // pre-fix rows (design D8 — never the hardcoded default for project events).
  const templateKey = resolveProjectEventTemplateKey({
    eventTemplate: event.template,
    projectTemplateRef:
      (event.projects as { templates?: { definition_ref?: string | null } | null } | null)
        ?.templates?.definition_ref ?? null,
  });
  const initialAnswers = (event.form_answers ?? {}) as AnswersTree;
  const capabilities = commercial.onboardingCapabilities;
  const catalogDesignId = commercial.production ? commercial.catalogDesignId : null;
  // The read-only derived display re-runs the transform at read time (same
  // pure output as the stored blob; '{}' drafts degrade to default + identity).
  const {
    invitation_config: derivedConfig,
    form_answers: canonicalInitialAnswers,
  } = buildCorrectedEventState({
    eventType,
    templateKey,
    answers: initialAnswers,
    eventIdentity: { name: event.name, slug: event.slug },
    capabilities,
    catalogDesignId,
  });
  // Use the exact same registry pipeline as the client onboarding. This
  // excludes compatibility-only sections and package-ineligible questions.
  const resolvedDefinition = resolveFormDefinition(eventType, capabilities, catalogDesignId);
  const correctionRoute = evaluateRoute(resolvedDefinition, canonicalInitialAnswers);
  const routeSectionIds = new Set(
    correctionRoute.path.map(
      (nodeId) => resolvedDefinition.graph?.nodes.find((node) => node.id === nodeId)?.sectionId ?? nodeId,
    ),
  );
  const sections = resolvedDefinition.sections.filter((section) => routeSectionIds.has(section.id));
  // Lucide component references cannot cross the Server -> Client boundary.
  const serializableFields = {
    ...resolvedDefinition,
    sections: sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) => ({
        ...field,
        options: field.options?.map((option) => ({
          value: option.value,
          label: option.label,
          description: option.description,
          illustration: option.illustration,
        })),
      })),
    })),
  };

  return {
    eventId: event.id,
    eventType,
    fields: serializableFields,
    initialAnswers: canonicalInitialAnswers,
    initialConfig: derivedConfig,
    eventName: event.name,
  };
}
