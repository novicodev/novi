import { ContentProfileSchema, type ContentProfile } from "./contracts";
import { NARRATIVE_ROLES } from "../narrative";
import type { SharedRuntimeInvitationData } from "../types";

/**
 * Transitional v1 snapshots predate ContentConfig. Summarize their projected
 * render data without inventing slots or reading a private brief at request time.
 * Canonical snapshots carry deriveContentProfile's result instead.
 */
export function runtimeContentProfile(data: SharedRuntimeInvitationData): ContentProfile {
  if (data.compositionProfile) return ContentProfileSchema.parse(data.compositionProfile);
  const narrativeRoles = NARRATIVE_ROLES.filter((role) => data.narrative?.[role] !== undefined);
  if (!narrativeRoles.includes("opening") && (data.content.invitation.heading?.trim()
    || data.content.invitation.paragraphs.some((p) => p.trim()))) narrativeRoles.push("opening");
  const detailKinds = [...new Set(data.content.details.map((detail) =>
    detail.kind === "dress-code" ? "dressCode" as const
      : detail.kind === "gifts" ? "gifts" as const : "note" as const,
  ))];
  const momentCount = data.moments?.length ?? 1;
  return ContentProfileSchema.parse({
    momentCount,
    narrativeRoles,
    ...(data.narrative?.transition?.target ? { transitionTarget: data.narrative.transition.target } : {}),
    detailKinds,
    hasHeroMedia: data.assets.some((asset) => asset.role === "hero"),
    galleryCount: data.assets.filter((asset) => asset.role === "gallery").length,
    capabilities: ["countdown", "guest-personalization", "rsvp-whatsapp"].filter((capability) =>
      data.capabilities.includes(capability as (typeof data.capabilities)[number]),
    ),
    hasVenueMap: Boolean(data.moments?.some((moment) => moment.venue.map)
      || (data.capabilities.includes("venue-map") && data.facts.event.venue.placeId)),
    hasFooter: Boolean(data.content.footer?.message?.trim() || data.content.footer?.hashtag?.trim()),
  });
}
