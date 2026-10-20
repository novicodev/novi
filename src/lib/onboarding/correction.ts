import type { InvitationConfig } from "@/lib/validation/invitation";
import { hydrateEventConfig } from "@/lib/validation/project";
import { getTemplate, isValidTemplateId } from "@/invitations/legacy/templates/registry";
import { defaultConfig as basicDefaultConfig } from "@/invitations/legacy/templates/basic-event-v1/config";
import { dropSupersededAnswers, resolveFormDefinition } from "./filter";
import { evaluateRoute, sanitizeReachableAnswers } from "./graph";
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

export type ServerOnboardingResolution = {
  answers: AnswersTree;
  route: ReturnType<typeof evaluateRoute>;
};

/**
 * Replace one section as an authoritative snapshot.
 *
 * A checkpoint is not a partial patch: fields removed or cleared by the
 * client must disappear from persisted answers, including fields from a
 * conditional branch that is no longer active.
 */
export function replaceSectionAnswers(input: {
  persisted: Record<string, unknown>;
  submitted: Record<string, unknown>;
  sectionFieldIds: readonly string[];
}): AnswersTree {
  const next = normalizeAnswers(input.persisted);
  for (const fieldId of input.sectionFieldIds) delete next[fieldId];
  return { ...next, ...normalizeAnswers(input.submitted) };
}

/**
 * Upgrade pre-graph XV answers to the dedicated XV field vocabulary.
 *
 * Older project events legitimately persisted the shared/base field ids. Once
 * XV gained its own navigation graph those ids remained known to the merged
 * registry, but no longer belonged to a reachable graph section. Treating
 * them as a forged abandoned-branch payload made the admin correction page
 * crash. This compatibility step is intentionally applied only while reading
 * and rebuilding trusted persisted state; request validation remains strict.
 */
export function migrateLegacyOnboardingAnswers(
  eventType: string,
  answers: Record<string, unknown>,
): AnswersTree {
  const normalized = normalizeAnswers(answers);
  if (eventType !== "xv") return normalized;

  const migrated: AnswersTree = { ...normalized };
  const promote = (legacyKey: string, xvKey: string) => {
    if (migrated[xvKey] === undefined && migrated[legacyKey] !== undefined) {
      migrated[xvKey] = migrated[legacyKey];
    }
    delete migrated[legacyKey];
  };

  const legacyCelebrant = migrated.celebrant;
  if (legacyCelebrant !== undefined) {
    if (migrated.xvFullName === undefined) migrated.xvFullName = legacyCelebrant;
    if (migrated.xvDisplayName === undefined) migrated.xvDisplayName = legacyCelebrant;
    delete migrated.celebrant;
  }

  promote("date", "xvDate");
  promote("eventDate", "xvDate");
  promote("time", "receptionTime");
  promote("location", "receptionVenue");
  promote("address", "receptionAddress");
  promote("guestCount", "xvGuestCount");
  promote("message", "xvDedication");
  promote("welcome", "xvWelcome");
  promote("celebrationInfo", "xvGuestInfo");
  promote("additionalInfo", "xvGuestInfo");
  promote("dressCode", "xvDressCode");
  promote("gifts", "xvGifts");
  promote("rsvp", "xvRsvp");
  promote("xvRsvpContact", "xvRsvpPhone");
  promote("xvGiftRegistryInfo", "xvGiftDetails");
  if (migrated.xvGifts === "gift_registry") migrated.xvGifts = "external_registry";

  if (migrated.xvDisplayName === undefined && migrated.xvFullName !== undefined) {
    migrated.xvDisplayName = migrated.xvFullName;
  }
  if (migrated.showParents === true && migrated.xvHosts === undefined && migrated.parentNames !== undefined) {
    migrated.xvHosts = migrated.parentNames;
  }
  const legacyCopy = [migrated.xvWelcome, migrated.xvDedication]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join("\n\n");
  if (legacyCopy && migrated.xvSourceText === undefined) {
    migrated.xvCopyMode = "adapt";
    migrated.xvSourceText = legacyCopy;
  }
  if (migrated.xvTextMode === undefined && migrated.xvCopyMode !== undefined) {
    migrated.xvTextMode = migrated.xvCopyMode === "novi_proposes" ? "novi_proposes" : "have_text";
  }
  if (migrated.xvTextMode === "have_text") {
    const primaryText = typeof migrated.xvSourceText === "string"
      ? migrated.xvSourceText
      : migrated.xvWelcome;
    const textParts = [primaryText, migrated.xvGuestInfo]
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0);
    migrated.xvWelcome = [...new Set(textParts)].join("\n\n");
    delete migrated.xvGuestInfo;
    if (migrated.xvTextAdjustment === undefined && migrated.xvCopyMode !== undefined) {
      migrated.xvTextAdjustment = migrated.xvCopyMode === "exact" ? "exact" : "novi_adjusts";
    }
  }
  delete migrated.xvCopyMode;
  delete migrated.xvSourceText;

  for (const key of [
    "xvFullName", "parentNames", "showParents", "xvGuestCount", "xvDedication",
    "momentEntrance", "momentWaltz", "momentDanceWithDad", "momentDanceWithMom",
    "momentShoeChange", "momentLastDoll", "momentCrowning", "momentToast",
    "highlightedMoment", "otherSpecialMoment", "godparents", "chamberlain", "court",
    "otherSpecialPeople",
  ]) {
    delete migrated[key];
  }

  return migrated;
}

/** Re-resolve from the trusted registry; client route claims are never authority. */
export function resolveServerOnboardingAnswers(input: {
  definition: import("./types").EventFormDefinition;
  answers: Record<string, unknown>;
  definitionId?: string;
  trustedDefinitionId?: string;
  definitionVersion?: number;
}): ServerOnboardingResolution {
  if (input.definitionId !== undefined && input.trustedDefinitionId !== undefined && input.definitionId !== input.trustedDefinitionId) {
    throw new Error(`Definition id mismatch: expected ${input.trustedDefinitionId}`);
  }
  const graphVersion = input.definition.graph?.version;
  if (graphVersion !== undefined && input.definitionVersion !== undefined && graphVersion !== input.definitionVersion) {
    throw new Error(`Definition version mismatch: expected ${graphVersion}`);
  }

  const normalized = normalizeAnswers(input.answers);
  const route = evaluateRoute(input.definition, normalized);
  const reachable = new Set(route.reachableFieldIds);
  const known = new Set(input.definition.sections.flatMap((section) => section.fields.map((field) => field.id)));
  const unreachable = Object.keys(normalized).filter((key) => key !== "type" && known.has(key) && !reachable.has(key));
  if (unreachable.length > 0) throw new Error(`Unreachable answers: ${unreachable.join(", ")}`);

  return { route, answers: sanitizeReachableAnswers(normalized, [...reachable, "type"]) };
}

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
  capabilities?: readonly string[];
  /** Trusted production family; absent for legacy callers. */
  catalogDesignId?: string | null;
}): CorrectedEventState {
  const template = input.templateKey ? getTemplate(input.templateKey) : null;
  const defaultConfig = template?.defaultConfig ?? basicDefaultConfig;

  const caps = input.capabilities ?? [];
  const canonical = migrateLegacyOnboardingAnswers(
    input.eventType,
    dropSupersededAnswers(input.eventType, input.answers),
  );
  const resolved = resolveServerOnboardingAnswers({
    definition: {
      ...resolveFormDefinition(input.eventType, caps, input.catalogDesignId),
    },
    answers: canonical,
  });
  const effectiveAnswers = resolved.answers;
  const cols = answersToEventColumns(effectiveAnswers);
  const resolvedType = cols.type ?? input.eventType;
  const config = hydrateEventConfig(
    answersToInvitationConfig(effectiveAnswers, defaultConfig, undefined, caps),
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
    form_answers: normalizeAnswers(effectiveAnswers),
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
