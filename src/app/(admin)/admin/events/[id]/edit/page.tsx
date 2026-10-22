import { loadProjectCommercialAccess } from "@/lib/commercial/project-access";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { migrateConfig } from "@/lib/validation/migrations/invitationConfig";
import { EditorClientWrapper } from "./EditorClientWrapper";
import { ProjectEventCorrection } from "./ProjectEventCorrection";
import { buildCorrectedEventState, resolveProjectEventTemplateKey } from "@/lib/onboarding/correction";
import { resolveFormDefinition } from "@/lib/onboarding/filter";
import { evaluateRoute } from "@/lib/onboarding/graph";
import type { AnswersTree } from "@/lib/onboarding/types";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function EditEventPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;

  // Auth gate BEFORE the fetch (CHAR-002 fix, defense in depth): anon or
  // non-admin gets null → notFound() without ever querying draft_config, so
  // the 404 payload cannot stream the draft (consistent with L23/L33 pattern).
  const supabase = await getAuthorizedClient();
  if (!supabase) notFound();

  // WU-3 (Slice 3): also read the project-event fields + the project join
  // (template fallback source). `projects(template_id, templates(definition_ref))`
  // resolves the FK chain projects.template_id → templates.definition_ref.
  const { data: event, error } = await supabase
    .from("events")
    .select(
      "id, slug, name, template, status, draft_config, updated_at, project_id, type, form_answers, projects(template_id, templates(definition_ref))",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !event) {
    notFound();
  }

  // ── WU-3 branch: PROJECT events (commercial wizard) → correction surface ──
  // The admin corrects the INPUT (form_answers + structured columns) and the
  // system re-derives the OUTPUT (invitation_config) via the same pure
  // transforms — unidirectional deterministic sync (ADR-0008 invariant 3;
  // invitation-editor R1.1). Legacy events (project_id null) keep the editor.
  if (event.project_id) {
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
    let commercial;
    try { commercial = await loadProjectCommercialAccess(createServiceRoleClient(), event.project_id); }
    catch { notFound(); }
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
    const fields = {
      ...resolvedDefinition,
      sections: resolvedDefinition.sections.filter((section) => routeSectionIds.has(section.id)),
    };
    // Lucide component references cannot cross the Server -> Client boundary.
    const serializableFields = {
      ...fields,
      sections: fields.sections.map((section) => ({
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

    return (
      <ProjectEventCorrection
        eventId={event.id}
        eventType={eventType}
        fields={serializableFields}
        initialAnswers={canonicalInitialAnswers}
        initialConfig={derivedConfig}
        eventName={event.name}
      />
    );
  }

  // Migrator at the draft READ boundary (spec: config-migration), then a
  // strict parse. An unparsable draft surfaces an EXPLICIT invalid-config
  // state — the stored blob is never silently replaced with defaultConfig
  // (that silent reset discarded user data; spec: No Silent Draft Reset).
  const { config: migratedDraft } = migrateConfig(event.draft_config);
  const parsed = InvitationConfigSchema.safeParse(migratedDraft);

  if (!parsed.success) {
    return (
      <EditorClientWrapper
        eventMeta={{ id: event.id, slug: event.slug, template: event.template }}
        configInvalid
        eventName={event.name}
        eventStatus={event.status}
      />
    );
  }

  return (
    <EditorClientWrapper
      eventMeta={{ id: event.id, slug: event.slug, template: event.template }}
      initialConfig={parsed.data}
      eventName={event.name}
      eventStatus={event.status}
    />
  );
}
