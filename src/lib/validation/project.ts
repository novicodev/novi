import { z } from "zod";
import { generateSlug, isValidSlug } from "@/lib/slug";
import { EVENT_TYPES } from "@/lib/onboarding/types";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import {
  answersToEventColumns,
  answersToInvitationConfig,
  legacyToAnswers,
  normalizeAnswers,
} from "@/lib/onboarding/transforms";
import type { InvitationConfig } from "./invitation";

/**
 * Project-draft intake contract v2 (event-onboarding — WU-1, design D7).
 *
 * Discriminated XOR union: the CANONICAL branch submits the wizard's raw
 * `answers` tree (validated permissively by `EventFormAnswersSchema`, D6); the
 * LEGACY branch keeps the sprint1 shape (`event` + `invitationConfig`) so the
 * still-alive `ProjectForm` keeps working byte-identically until Slice 2
 * removes both together. The Server Action validates the payload here, runs
 * the pure transforms server-side (answers → structured columns + derived
 * `invitation_config` projection — ADR-0008 invariant 2), re-validates the
 * full blob against `InvitationConfigSchema` at the strict boundary, and sends
 * the RPC v2 params (`buildProjectDraftRpcParams`, incl. `p_form_answers`).
 */

const noMarkup = (message: string) => !/[<>]/.test(message);

const validCalendarDate = (value: string) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

const customerSchema = z.object({
  name: z.string().trim().min(2, "Nombre inválido").max(120).refine(noMarkup, "Texto inválido"),
  email: z.union([z.email("Email inválido"), z.literal("")]).optional(),
  phone: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === "" || v.length >= 3, "Teléfono inválido")
    .refine(noMarkup, "Texto inválido")
    .optional(),
});

/** Legacy draft event shape (sprint1 `ProjectForm`) — kept until Slice 2. */
const LegacyEventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  // Optional fields accept "" (unfilled form inputs) and normalize to undefined.
  celebrant: z
    .union([z.string().trim().max(100).refine(noMarkup, "Texto inválido"), z.literal("")])
    .optional(),
  date: z
    .union([
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida")
        .refine(validCalendarDate, "Fecha inválida"),
      z.literal(""),
    ])
    .optional(),
  time: z
    .union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora inválida"), z.literal("")])
    .optional(),
  location: z
    .union([z.string().trim().max(200).refine(noMarkup, "Texto inválido"), z.literal("")])
    .optional(),
});

/**
 * XOR union by shape (D7): either the canonical `answers` tree (permissive,
 * D6) or the legacy `event` + `invitationConfig` pair — never both, never
 * neither. A canonical payload MUST NOT carry `invitationConfig`: the derived
 * projection is the transform's job, never client-assembled (ADR-0008 / form ≠
 * editor). Refines express the exclusivity that a literal-key discriminated
 * union cannot (the branches differ by shape, not by a literal field).
 */
export const CreateProjectDraftSchema = z
  .object({
    customer: customerSchema,
    packageId: z.uuid("Paquete inválido"),
    templateId: z.uuid("Plantilla inválida"),
    answers: EventFormAnswersSchema.optional(),
    event: LegacyEventSchema.optional(),
    // Structure-only here: the action hydrates event identity and re-validates
    // the FULL blob against InvitationConfigSchema (strict boundary) before RPC.
    invitationConfig: z.record(z.string(), z.unknown()).optional(),
    honeypot: z.string().max(200).optional(),
    idempotencyKey: z.string().regex(IDEMPOTENCY_KEY_PATTERN, "Clave inválida"),
  })
  .refine((v) => (v.answers !== undefined) !== (v.event !== undefined), {
    message: "Provide either answers or the legacy event fields, never both",
  })
  .refine((v) => v.event === undefined || v.invitationConfig !== undefined, {
    message: "Legacy event requires invitationConfig",
  })
  .refine((v) => v.answers === undefined || v.invitationConfig === undefined, {
    message: "Answers input must not carry invitationConfig (transform-only writer)",
  });

export type CreateProjectDraftInput = z.infer<typeof CreateProjectDraftSchema>;

/** Empty optional strings → undefined; honeypot defaults to "". */
export function normalizeCreateProjectDraftInput(
  input: CreateProjectDraftInput,
): CreateProjectDraftInput {
  return {
    ...input,
    customer: {
      ...input.customer,
      email: input.customer.email || undefined,
      phone: input.customer.phone || undefined,
    },
    event: input.event
      ? {
          ...input.event,
          celebrant: input.event.celebrant || undefined,
          date: input.event.date || undefined,
          time: input.event.time || undefined,
          location: input.event.location || undefined,
        }
      : undefined,
    honeypot: input.honeypot || "",
  };
}

/**
 * Rate-limit fingerprint source: the customer email when present (an abusive
 * caller must change emails to bypass), otherwise the idempotency hash.
 */
export function fingerprintSource(
  input: CreateProjectDraftInput,
  idempotencyHash: string,
): string {
  const email = input.customer.email?.trim().toLowerCase();
  return email || `key:${idempotencyHash}`;
}

/**
 * Fill the celebration identity into the blob's `event` section (editor
 * `updateSection` semantics). The DB columns stay authoritative; this keeps the
 * renderer-facing blob consistent (countdown fallback reads event.date, etc.).
 */
export function hydrateEventConfig(
  config: Record<string, unknown>,
  event: {
    type: string;
    celebrant?: string;
    date?: string;
    time?: string;
    location?: string;
  },
  identity: { name: string; slug: string },
): InvitationConfig {
  const base = config as Partial<InvitationConfig>;
  return {
    ...(base as InvitationConfig),
    event: {
      ...(base.event as InvitationConfig["event"] | undefined),
      name: identity.name,
      slug: identity.slug,
      type: event.type,
      date: event.date ?? null,
      time: event.time ?? null,
      location: event.location ?? null,
    },
  } as InvitationConfig;
}

/**
 * Map the validated payload to the `create_project_draft` v2 parameter set.
 *
 * - CANONICAL branch: `answers` → pure transforms → structured columns +
 *   derived projection merged over `templateDefaultConfig` (REQUIRED for this
 *   branch — the action resolves it from the selected template); the tree is
 *   persisted verbatim as `p_form_answers`.
 * - LEGACY branch: byte-identical v1 mapping, PLUS `p_form_answers` derived
 *   from the legacy event via `legacyToAnswers` (transitional, D7).
 */
export function buildProjectDraftRpcParams(
  input: CreateProjectDraftInput,
  templateDefaultConfig?: InvitationConfig,
): Record<string, unknown> {
  const common = {
    p_customer_name: input.customer.name,
    p_customer_email: input.customer.email || null,
    p_customer_phone: input.customer.phone || null,
    p_package_id: input.packageId,
    p_template_id: input.templateId,
  };

  if (input.answers !== undefined) {
    if (!templateDefaultConfig) {
      throw new Error(
        "buildProjectDraftRpcParams: templateDefaultConfig is required for answers input",
      );
    }
    const answers = normalizeAnswers(input.answers);
    const cols = answersToEventColumns(answers);
    // Defensive fallback: a type-less tree (permissive schema allows it) must
    // never produce a NULL p_event_type — the RPC slug derivation would break.
    const resolvedType = cols.type ?? "otro";
    const previewSlug = generateSlug(`${input.customer.name} ${resolvedType}`);
    const config = hydrateEventConfig(
      answersToInvitationConfig(answers, templateDefaultConfig),
      {
        type: resolvedType,
        celebrant: cols.celebrant ?? undefined,
        date: cols.date ?? undefined,
        time: cols.time ?? undefined,
        location: cols.location ?? undefined,
      },
      {
        name: input.customer.name.slice(0, 100),
        slug: isValidSlug(previewSlug) ? previewSlug : "evento",
      },
    );
    return {
      ...common,
      p_event_type: resolvedType,
      p_event_celebrant: cols.celebrant,
      p_event_date: cols.date,
      p_event_time: cols.time,
      p_event_location: cols.location,
      p_invitation_config: config,
      p_form_answers: answers,
    };
  }

  // Legacy branch: the schema refines guarantee `event` (and, with it,
  // `invitationConfig`) whenever `answers` is absent — narrow for TS.
  const legacyEvent = input.event;
  if (!legacyEvent) {
    throw new Error("buildProjectDraftRpcParams: legacy event required when answers are absent");
  }
  const previewSlug = generateSlug(`${input.customer.name} ${legacyEvent.type}`);
  const config = hydrateEventConfig(input.invitationConfig ?? {}, legacyEvent, {
    name: input.customer.name.slice(0, 100),
    slug: isValidSlug(previewSlug) ? previewSlug : "evento",
  });
  return {
    ...common,
    p_event_type: legacyEvent.type,
    p_event_celebrant: legacyEvent.celebrant || null,
    p_event_date: legacyEvent.date || null,
    p_event_time: legacyEvent.time || null,
    p_event_location: legacyEvent.location || null,
    p_invitation_config: config,
    p_form_answers: legacyToAnswers(legacyEvent),
  };
}

/**
 * Editor `updateSection` semantics as a pure function: shallow-merge a top-level
 * section (arrays replaced wholesale). Used by the public form's minimal
 * InvitationConfig builder — same semantics as the admin editor store.
 */
export function applyConfigEdit<K extends keyof InvitationConfig>(
  config: InvitationConfig,
  section: K,
  partial: Partial<InvitationConfig[K]>,
): InvitationConfig {
  const current = config[section];
  const next = Array.isArray(current)
    ? (partial as unknown as typeof current)
    : { ...(current as object), ...(partial as object) };
  return { ...config, [section]: next } as InvitationConfig;
}

/** Loopback host check — the local-stack guard never touches hosted URLs. */
export function isLoopbackUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
    return hostname === "127.0.0.1" || hostname === "localhost" || hostname === "::1";
  } catch {
    return false;
  }
}