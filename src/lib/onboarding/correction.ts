import type { InvitationConfig } from "@/lib/validation/invitation";
import { hydrateEventConfig } from "@/lib/validation/project";
import { getTemplate, isValidTemplateId } from "@/templates/registry";
import { defaultConfig as basicDefaultConfig } from "@/templates/basic-event-v1/config";
import { dropSupersededAnswers } from "./filter";
import { answersToEventColumns, answersToInvitationConfig, normalizeAnswers } from "./transforms";
import type { AnswersTree } from "./types";

/**
 * WU-3 admin correction (Slice 3 — design D8, invitation-editor R1.1).
 *
 * The admin corrects the INPUT (answers/structured data) and the system
 * re-derives the OUTPUT (`invitation_config`) through the SAME pure transforms
 * `createProjectDraft` uses — a unidirectional, deterministic sync
 * `form_answers → transform → invitation_config` (ADR-0008 invariant 3).
 * `invitation_config` is NEVER hand-edited: this module is the transform-only
 * writer of the derived projection (no second editor).
 *
 * - `buildCorrectedEventState` produces the atomic UPDATE payload: canonical
 *   `form_answers` (+ supersede trust-boundary strip) + structured A columns +
 *   derived C projection merged over the template default.
 * - `resolveProjectEventTemplateKey` resolves the template for project events:
 *   `events.template` (the RPC v2 fix from WU-1) first, with the join fallback
 *   `projects.template_id → templates.definition_ref` for pre-fix rows.
 * - `derivedConfigSummary` renders the read-only derived projection for the
 *   admin correction panel (staff see what the transform produced, never an
 *   editable blob).
 */

/** The atomic correction state: everything `correctProjectEventAnswers` writes. */
export type CorrectedEventState = {
  form_answers: AnswersTree;
  celebrant: string | null;
  date: string | null;
  time: string | null;
  location: string | null;
  invitation_config: InvitationConfig;
};

/**
 * Resolve the registry template key for a project event. `events.template` is
 * the WU-1 RPC fix (definition_ref of the selected template); pre-fix rows may
 * carry a stale/absent value, so the join fallback
 * (`projects.template_id → templates.definition_ref`) is tried next. Returns
 * null when neither resolves — callers fall back to the basic default config.
 */
export function resolveProjectEventTemplateKey(args: {
  eventTemplate: string | null;
  projectTemplateRef: string | null;
}): string | null {
  if (args.eventTemplate && isValidTemplateId(args.eventTemplate)) return args.eventTemplate;
  if (args.projectTemplateRef && isValidTemplateId(args.projectTemplateRef)) return args.projectTemplateRef;
  return null;
}

/**
 * Derive the full corrected state from validated answers — pure and
 * deterministic (byte-identical for the same input). Runs the SAME transforms
 * as the public intake (answersToEventColumns + answersToInvitationConfig over
 * the resolved template default, hydrated with the event identity) and applies
 * the supersede trust-boundary strip so the persisted tree is canonical.
 * Empty answers ('{}' — pre-onboarding drafts) degrade to the template default
 * plus identity (no crash, ADR-0008 / invitation-editor R1.1).
 */
export function buildCorrectedEventState(input: {
  eventType: string;
  /** Resolved registry key (events.template or join fallback); null → default config. */
  templateKey: string | null;
  /** Already schema-validated answers (EventFormAnswersSchema). */
  answers: AnswersTree;
  eventIdentity: { name: string; slug: string };
}): CorrectedEventState {
  const template = input.templateKey ? getTemplate(input.templateKey) : null;
  const defaultConfig = template?.defaultConfig ?? basicDefaultConfig;

  const canonical = dropSupersededAnswers(input.eventType, input.answers);
  const cols = answersToEventColumns(canonical);
  const resolvedType = cols.type ?? input.eventType;
  const config = hydrateEventConfig(
    answersToInvitationConfig(canonical, defaultConfig),
    {
      type: resolvedType,
      celebrant: cols.celebrant ?? undefined,
      date: cols.date ?? undefined,
      time: cols.time ?? undefined,
      location: cols.location ?? undefined,
    },
    {
      name: input.eventIdentity.name.slice(0, 100),
      slug: input.eventIdentity.slug,
    },
  );

  return {
    form_answers: normalizeAnswers(canonical),
    celebrant: cols.celebrant,
    date: cols.date,
    time: cols.time,
    location: cols.location,
    invitation_config: config,
  };
}

/** One labeled row of the read-only derived projection (panel display). */
export type ConfigSummaryRow = { label: string; value: string | boolean | null };

/**
 * Extract the transform's derived projections into labeled display rows —
 * exactly the homes the transform writes (D5), so staff see the OUTPUT the
 * system derived, never an editable blob. Null = absent answer (template
 * default kept).
 */
export function derivedConfigSummary(config: InvitationConfig): ConfigSummaryRow[] {
  const event = config.event ?? {};
  const location = config.location ?? {};
  return [
    { label: "Protagonistas", value: event.protagonists ?? null },
    { label: "Fecha", value: event.date ?? null },
    { label: "Hora", value: event.time ?? null },
    { label: "Lugar", value: event.location ?? null },
    { label: "Dirección", value: location.address ?? null },
    { label: "Descripción", value: event.description ?? null },
    { label: "Mensaje", value: config.intro?.story ?? null },
    { label: "Bienvenida", value: config.hero?.subtitle ?? null },
    { label: "RSVP", value: config.rsvp?.enabled ?? null },
  ];
}