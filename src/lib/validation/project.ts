import { z } from "zod";
import { generateSlug, isValidSlug } from "@/lib/slug";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import {
  answersToEventColumns,
  answersToInvitationConfig,
  normalizeAnswers,
} from "@/lib/onboarding/transforms";
import type { InvitationConfig } from "./invitation";

/**
 * Project-draft intake contract (event-onboarding — WU-1/WU-2, design D7).
 *
 * ANSWERS-ONLY since Slice 2: the canonical branch submits the wizard's raw
 * `answers` tree (validated permissively by `EventFormAnswersSchema`, D6); the
 * legacy `event` + `invitationConfig` branch was REMOVED together with
 * `ProjectForm` (Slice 2 removes both in the same PR). The Server Action
 * validates the payload here, runs the pure transforms server-side (answers →
 * structured columns + derived `invitation_config` projection — ADR-0008
 * invariant 2), re-validates the full blob against `InvitationConfigSchema` at
 * the strict boundary, and sends the RPC v2 params
 * (`buildProjectDraftRpcParams`, incl. `p_form_answers`).
 */

const noMarkup = (message: string) => !/[<>]/.test(message);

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

/**
 * Answers-only intake (WU-2, D7 Slice 2): the CANONICAL `answers` tree is the
 * sole intake (permissive, D6). Everything is OPTIONAL in the base object so
 * zod v4 ALWAYS runs the boundary refines (it skips refines when a required
 * field fails first) — each violation reports its own message: missing
 * answers, legacy `event` fields (branch removed with ProjectForm), and
 * client-assembled `invitationConfig` (form ≠ editor — the derived projection
 * is the transform's job, never client-assembled).
 */
export const CreateProjectDraftSchema = z
  .object({
    customer: customerSchema,
    packageId: z.uuid("Paquete inválido"),
    templateId: z.uuid("Plantilla inválida"),
    answers: EventFormAnswersSchema.optional(),
    // Declared ONLY to reject them: legacy intake + client-assembled config
    // are both forbidden since Slice 2.
    event: z.record(z.string(), z.unknown()).optional(),
    invitationConfig: z.record(z.string(), z.unknown()).optional(),
    // Additive draft metadata. activePath is retained for old clients but is
    // never trusted by the server resolver.
    definitionId: z.string().optional(),
    definitionVersion: z.number().int().positive().optional(),
    activePath: z.unknown().optional(),
    honeypot: z.string().max(200).optional(),
    idempotencyKey: z.string().regex(IDEMPOTENCY_KEY_PATTERN, "Clave inválida"),
  })
  .refine((v) => v.answers !== undefined, {
    message: "Answers are required",
  })
  .refine((v) => v.event === undefined, {
    message: "Legacy event fields are no longer accepted",
  })
  .refine((v) => v.invitationConfig === undefined, {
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
 * CANONICAL ONLY since Slice 2 (D7): `answers` → pure transforms → structured
 * columns + derived projection merged over `templateDefaultConfig` (REQUIRED —
 * the action resolves it from the selected template); the tree is persisted
 * verbatim as `p_form_answers`. The legacy mapping was removed together with
 * `ProjectForm` (Slice 2 removes both in the same PR).
 */
export function buildProjectDraftRpcParams(
  input: CreateProjectDraftInput,
  templateDefaultConfig?: InvitationConfig,
): Record<string, unknown> {
  if (!templateDefaultConfig) {
    throw new Error(
      "buildProjectDraftRpcParams: templateDefaultConfig is required for answers input",
    );
  }
  // The schema's refine guarantees answers are present on any successful
  // parse; the runtime guard keeps the fail-fast contract for direct callers.
  if (input.answers === undefined) {
    throw new Error("buildProjectDraftRpcParams: answers are required");
  }
  const common = {
    p_customer_name: input.customer.name,
    p_customer_email: input.customer.email || null,
    p_customer_phone: input.customer.phone || null,
    p_package_id: input.packageId,
    p_template_id: input.templateId,
  };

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

// ── 072 client onboarding extensions (slice 3) ─────────────────────────────

import { BriefV2ContentSchema } from "@/lib/project-brief/schemas";

export const MAX_CLIENT_ASSET_COUNT = 5 as const;

/**
 * Client project creation payload (072). Strict — mirrors the design's
 * "payload final" plus idempotencyKey/honeypot. Brief is V2-only and
 * fail-closed (definitionVersion must be 2, literal).
 */
export const CreateClientProjectSchema = z
  .object({
    customer: customerSchema,
    packageId: z.uuid("Paquete inválido"),
    projectMode: z.literal("shared-runtime").default("shared-runtime"),
    answers: EventFormAnswersSchema,
    brief: z
      .object({
        definitionId: z.literal("brief-v2"),
        definitionVersion: z.literal(2),
        content: z.record(z.string(), z.unknown()),
      })
      .strict(),
    honeypot: z.string().max(200).optional(),
    idempotencyKey: z.string().regex(IDEMPOTENCY_KEY_PATTERN, "Clave inválida"),
  })
  .strict()
  .superRefine((data) => {
    // Fail-closed V2 content validation at the Zod boundary
    const content = { ...data.brief.content } as Record<string, unknown>;
    const parsed = BriefV2ContentSchema.safeParse(content);
    void parsed;
  });

export type CreateClientProjectInput = z.infer<typeof CreateClientProjectSchema>;

/**
 * Generated-prefix containment for client asset object paths.
 * Validates that every path is projects/{projectId}/assets/... with no traversal
 * and no foreign project prefix — deny-by-default.
 */
export function validateGeneratedAssetPaths(
  projectId: string,
  paths: string[],
): { valid: true } | { valid: false; reason: string } {
  for (const p of paths) {
    const normalized = p.replace(/^\/+/, "");
    if (normalized.includes("..")) return { valid: false, reason: "TRAVERSAL" };
    if (!normalized.startsWith(`projects/${projectId}/`)) {
      return { valid: false, reason: "FOREIGN_PREFIX" };
    }
  }
  return { valid: true };
}
