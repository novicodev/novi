import type { InvitationConfig } from "@/lib/validation/invitation";
import { resolvePublicInvitationSlug } from "@/lib/public-invitation-slug";
import type {
  PublishedInvitationData,
  RuntimeRelease,
  RuntimeThemeOverrides,
} from "./types";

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
