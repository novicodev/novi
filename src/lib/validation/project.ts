import { z } from "zod";
import { generateSlug, isValidSlug } from "@/lib/slug";
import type { InvitationConfig } from "./invitation";

/**
 * Project-draft intake contract (sprint1-sales-machine — WU-5).
 *
 * The public sales form collects customer contacts + package/template selection
 * + structured celebration fields + an `InvitationConfig` blob (bootstrapped
 * from the chosen template's `defaultConfig` and edited via `applyConfigEdit`,
 * the `updateSection` semantics). The Server Action validates the payload here,
 * then hydrates event identity into the blob (`hydrateEventConfig`) and sends
 * the RPC params (`buildProjectDraftRpcParams`) to `create_project_draft` over
 * the service-role client.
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

export const CreateProjectDraftSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2, "Nombre inválido").max(120).refine(noMarkup, "Texto inválido"),
    email: z.union([z.email("Email inválido"), z.literal("")]).optional(),
    phone: z
      .string()
      .trim()
      .max(160)
      .refine((v) => v === "" || v.length >= 3, "Teléfono inválido")
      .refine(noMarkup, "Texto inválido")
      .optional(),
  }),
  packageId: z.uuid("Paquete inválido"),
  templateId: z.uuid("Plantilla inválida"),
  event: z.object({
    type: z.enum(["boda", "xv", "cumpleanos", "otro"]),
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
  }),
  // Structure-only here: the action hydrates event identity and re-validates the
  // FULL blob against InvitationConfigSchema (strict boundary) before the RPC.
  invitationConfig: z.record(z.string(), z.unknown()),
  honeypot: z.string().max(200).optional(),
  idempotencyKey: z.string().regex(IDEMPOTENCY_KEY_PATTERN, "Clave inválida"),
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
    event: {
      ...input.event,
      celebrant: input.event.celebrant || undefined,
      date: input.event.date || undefined,
      time: input.event.time || undefined,
      location: input.event.location || undefined,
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

/** Map the validated payload to the `create_project_draft` RPC parameter set. */
export function buildProjectDraftRpcParams(
  input: CreateProjectDraftInput,
): Record<string, unknown> {
  const previewSlug = generateSlug(`${input.customer.name} ${input.event.type}`);
  const config = hydrateEventConfig(input.invitationConfig, input.event, {
    name: input.customer.name.slice(0, 100),
    slug: isValidSlug(previewSlug) ? previewSlug : "evento",
  });
  return {
    p_customer_name: input.customer.name,
    p_customer_email: input.customer.email || null,
    p_customer_phone: input.customer.phone || null,
    p_package_id: input.packageId,
    p_template_id: input.templateId,
    p_event_type: input.event.type,
    p_event_celebrant: input.event.celebrant || null,
    p_event_date: input.event.date || null,
    p_event_time: input.event.time || null,
    p_event_location: input.event.location || null,
    p_invitation_config: config,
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