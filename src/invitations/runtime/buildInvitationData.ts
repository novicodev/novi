import type { InvitationConfig } from "@/lib/validation/invitation";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import type {
  PublishedInvitationData,
  RuntimeRelease,
  RuntimeThemeOverrides,
  SharedRuntimeDraftDocument,
} from "./types";
import type { ResolvedDesignPlan } from "./resolveDesignPlan";

export const RUNTIME_TIME_ZONE = "America/Bogota";

function nonEmpty(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed || undefined;
}

function buildThemeOverrides(config: InvitationConfig): RuntimeThemeOverrides | undefined {
  const theme: RuntimeThemeOverrides = {
    background: nonEmpty(config.theme.bgPrimary),
    surface: nonEmpty(config.theme.bgSurface),
    text: nonEmpty(config.theme.textMain) ?? nonEmpty(config.theme.primaryColor),
    muted: nonEmpty(config.theme.textMuted) ?? nonEmpty(config.theme.secondaryColor),
    primary: nonEmpty(config.theme.brandPrimary) ?? nonEmpty(config.theme.primaryColor),
    accent: nonEmpty(config.theme.accentGold) ?? nonEmpty(config.theme.secondaryColor),
    body: nonEmpty(config.theme.fontSans) ?? nonEmpty(config.theme.fontFamily),
    display: nonEmpty(config.theme.fontSerif) ?? nonEmpty(config.theme.fontFamily),
    script: nonEmpty(config.theme.fontScript),
  };

  return Object.values(theme).some(Boolean) ? theme : undefined;
}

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
 * Shared Runtime contract can carry every fact needed to execute it. RSVP,
 * music and maps stay absent until their public runtime data contracts exist;
 * advertising them now would create a capability with no executable payload.
 */
export function resolveSharedRuntimeCapabilities(
  config: InvitationConfig,
  projectCapabilities: readonly string[],
) {
  const product = new Set(projectCapabilities);
  return [
    ...(config.countdown.enabled ? ["countdown" as const] : []),
    ...(product.has("guestManagement") ? ["guest-personalization" as const] : []),
  ];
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
  capturedAt: string;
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

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      release: { implementationKey: "shared-runtime", version: 1 },
      provenance: {
        source: designPlan.provenance.source,
        sourceRevision: designPlan.provenance.sourceRevision,
        capturedAt: input.capturedAt,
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
      designPreferences: designPlan.designPreferences,
      resolvedDesignPlan: { key: designPlan.key, revision: designPlan.revision },
      layoutKey: designPlan.layoutKey,
      variants: designPlan.variants,
      themeTokens: designPlan.themeTokens,
      assets: designPlan.assets,
    },
  };
}

/** Build the runtime document from the canonical, server-read invitation config. */
export function buildInvitationData(
  config: InvitationConfig,
  identity: { eventSlug: string; projectSlug?: string | null },
  release: RuntimeRelease,
): PublishedInvitationData | null {
  const eventStartsAt = startsAt(config);
  const protagonist = config.event.protagonists?.trim() || config.event.name.trim();
  const venueName = config.location.name?.trim();
  const venueAddress = config.location.address?.trim();
  // Onboarding does not collect a separate hero title. Preserve an explicit
  // title when present; otherwise derive it from the confirmed protagonist.
  const title = config.hero.title.trim() || protagonist;
  if (!eventStartsAt || !venueName || !venueAddress || !title || !protagonist) return null;

  const publicSlug = resolvePublicInvitationSlug(identity.eventSlug, identity.projectSlug);
  const gallery = config.gallery.filter((src) => src.trim()).map((src, index) => ({
    id: `gallery-${index + 1}`,
    kind: "gallery" as const,
    src,
    alt: `${config.event.name} — imagen ${index + 1}`,
  }));
  const assets = config.hero.image?.trim()
    ? [{ id: "hero", kind: "hero" as const, src: config.hero.image.trim(), alt: config.event.name }]
    : [];
  const details = config.location.description?.trim()
    ? [{ id: "location", title: "Detalles", body: config.location.description.trim() }]
    : [];
  const capabilities = [
    ...(config.countdown.enabled ? ["countdown" as const] : []),
    ...(config.rsvp.enabled && config.rsvp.whatsappNumber?.trim() ? ["rsvp-whatsapp" as const] : []),
    ...(config.location.mapsUrl?.trim() ? ["venue-map" as const] : []),
    ...(config.musicUrl?.trim() ? ["music" as const] : []),
  ];

  return {
    release,
    theme: buildThemeOverrides(config),
    event: {
      slug: publicSlug,
      name: config.event.name,
      type: config.event.type,
      startsAt: eventStartsAt,
      timeZone: RUNTIME_TIME_ZONE,
      venue: {
        name: venueName,
        address: venueAddress,
        directionsUrl: config.location.mapsUrl?.trim() || null,
        mapEmbedUrl: null,
      },
    },
    content: {
      hero: {
        eyebrow: config.intro?.guestLabel ?? null,
        kicker: config.hero.subtitle ?? null,
        title,
        protagonist,
        venueLabel: venueName,
      },
      invitation: {
        hostLabel: null,
        hosts: null,
        invitationLine: null,
        heading: null,
        paragraphs: config.intro?.story?.trim() ? [config.intro.story.trim()] : [],
        signature: protagonist,
      },
      details,
      footer: null,
    },
    assets: [...assets, ...gallery],
    capabilities,
    rsvp:
      config.rsvp.enabled && config.rsvp.whatsappNumber?.trim()
        ? {
            channel: "whatsapp",
            phone: config.rsvp.whatsappNumber.trim(),
            message: config.rsvp.text?.trim() || `Confirmo mi asistencia a ${config.event.name}.`,
            deadline: config.rsvp.deadline?.trim() ? `${config.rsvp.deadline.trim()}T23:59:59-05:00` : null,
          }
        : null,
    music: config.musicUrl?.trim()
      ? { src: config.musicUrl.trim(), title: "Música", artist: null }
      : null,
  };
}
