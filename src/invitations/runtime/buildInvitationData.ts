import type { InvitationConfig } from "@/lib/validation/invitation";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import type { SharedRuntimeDraftDocument } from "./types";
import type { ResolvedDesignPlan } from "./resolveDesignPlan";
import {
  resolveSharedRuntimeCapabilityResolution,
  validatePersistedSharedRuntimeCapabilities,
} from "./capabilities";

export const RUNTIME_TIME_ZONE = "America/Bogota";

function startsAt(config: InvitationConfig): string | null {
  const date = config.event.date?.trim();
  const time = config.event.time?.trim();
  if (!date || !time) return null;
  const normalizedTime = /^\d{2}:\d{2}$/.test(time) ? `${time}:00` : time;
  if (!/^\d{2}:\d{2}:\d{2}$/.test(normalizedTime)) return null;
  return `${date}T${normalizedTime}-05:00`;
}

function sharedEventType(value: string): "xv" | "wedding" | "birthday" | "other" {
  return value === "xv" || value === "wedding" || value === "birthday" ? value : "other";
}

/**
 * Translate product capabilities into runtime behavior only when the current
 * Shared Runtime contract can carry every fact needed to execute it. Music and
 * maps stay absent until their public runtime data contracts exist; advertising
 * them now would create a capability with no executable payload.
 */
export function resolveSharedRuntimeCapabilities(
  config: InvitationConfig,
  projectGrants: readonly import("@/lib/commercial/entitlements").ProjectEntitlementGrant[],
  runtimeFacts: Parameters<typeof resolveSharedRuntimeCapabilityResolution>[0]["runtimeFacts"],
) {
  return resolveSharedRuntimeCapabilityResolution({
    release: { implementationKey: "shared-runtime", version: 1 },
    projectGrants,
    runtimeFacts,
    countdownEnabled: config.countdown.enabled,
  }).capabilities;
}

export type BuildSharedRuntimeDraftResult =
  | { ok: true; data: SharedRuntimeDraftDocument }
  | { ok: false; error: string };

/**
 * Builds a schema-ready Shared Runtime draft from the canonical invitation
 * projection and the closed decision produced by `resolveDesignPlan`.
 * It intentionally ignores legacy public URLs in `hero.image` and `gallery`:
 * shared drafts may reference only authorized private asset IDs from the plan.
 */
export function buildSharedRuntimeDraft(input: {
  config: InvitationConfig;
  identity: { eventSlug: string; projectSlug?: string | null };
  designPlan: ResolvedDesignPlan;
  rsvp?: SharedRuntimeDraftDocument["rsvp"];
  capturedAt: string;
  sourceSnapshots: SharedRuntimeDraftDocument["provenance"]["sources"];
}): BuildSharedRuntimeDraftResult {
  const { config, designPlan } = input;
  const eventStartsAt = startsAt(config);
  const protagonist = config.event.protagonists?.trim() || config.event.name.trim();
  const venueName = config.location.name?.trim();
  const venueAddress = config.location.address?.trim();
  const title = config.hero.title.trim() || protagonist;
  if (!eventStartsAt || !venueName || !venueAddress || !title || !protagonist) {
    return { ok: false, error: "Faltan fecha, hora, protagonista o lugar confirmados para construir la invitación." };
  }
  if (Number.isNaN(Date.parse(input.capturedAt))) {
    return { ok: false, error: "La procedencia del runtime debe incluir una fecha de captura válida." };
  }
  const capabilityIssues = validatePersistedSharedRuntimeCapabilities({
    release: { implementationKey: "shared-runtime", version: 1 },
    layoutKey: designPlan.layoutKey,
    capabilities: designPlan.capabilities,
  });
  if (capabilityIssues.length) {
    return {
      ok: false,
      error: `La capability ${capabilityIssues[0].capability} no tiene un contrato ejecutable para Shared Runtime v1.`,
    };
  }
  const hasWhatsAppRsvp = designPlan.capabilities.includes("rsvp-whatsapp");
  if (hasWhatsAppRsvp && !input.rsvp) {
    return { ok: false, error: "WhatsApp RSVP requiere un contacto y payload normalizados antes de publicar." };
  }
  if (!hasWhatsAppRsvp && input.rsvp) {
    return { ok: false, error: "WhatsApp RSVP no puede persistir un payload sin capability activa." };
  }

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      release: { implementationKey: "shared-runtime", version: 1 },
      provenance: {
        source: designPlan.provenance.source,
        sourceRevision: designPlan.provenance.sourceRevision,
        capturedAt: input.capturedAt,
        sources: input.sourceSnapshots,
      },
      facts: {
        event: {
          slug: resolvePublicInvitationSlug(input.identity.eventSlug, input.identity.projectSlug),
          name: config.event.name,
          type: sharedEventType(config.event.type),
          startsAt: eventStartsAt,
          timeZone: RUNTIME_TIME_ZONE,
          venue: { name: venueName, address: venueAddress },
        },
      },
      content: {
        hero: {
          eyebrow: config.intro?.guestLabel ?? null,
          title,
          protagonist,
          venueLabel: venueName,
        },
        invitation: {
          heading: null,
          paragraphs: config.intro?.story?.trim() ? [config.intro.story.trim()] : [],
          signature: protagonist,
        },
        details: config.location.description?.trim()
          ? [{ kind: "note" as const, title: "Detalles", body: config.location.description.trim() }]
          : [],
        footer: null,
      },
      capabilities: designPlan.capabilities,
      ...(hasWhatsAppRsvp ? { rsvp: input.rsvp } : {}),
      designPreferences: designPlan.designPreferences,
      resolvedDesignPlan: { key: designPlan.key, revision: designPlan.revision },
      layoutKey: designPlan.layoutKey,
      variants: designPlan.variants,
      themeTokens: designPlan.themeTokens,
      assets: designPlan.assets,
    },
  };
}
