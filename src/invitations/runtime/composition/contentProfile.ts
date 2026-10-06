import { CapabilityConfigSchema, ContentConfigSchema, InvitationConfigV1DraftSchema, type InvitationConfigV1Draft, type CapabilityConfig, type ContentConfig } from "../invitationConfigV1";
import { NARRATIVE_ROLES } from "../narrative";
import { ContentProfileSchema, DETAIL_KINDS, type ContentProfile } from "./contracts";

type AssetRole = InvitationConfigV1Draft["assets"][number]["role"];
const AssetRolesSchema = InvitationConfigV1DraftSchema.shape.assets.element
  .pick({ role: true }).array().max(24)
  .refine((assets) => assets.filter((asset) => asset.role === "hero").length <= 1);

const capabilityFields = {
  countdown: "countdown",
  guestPersonalization: "guest-personalization",
  whatsappRsvp: "rsvp-whatsapp",
} as const satisfies Record<keyof CapabilityConfig, ContentProfile["capabilities"][number]>;

/**
 * Inputs must already be authorized/normalized by the canonical compiler.
 * This summary has no names, slugs, copy, guest identity or private media paths.
 * Validation does not replace entitlement, asset consent or project isolation.
 */
export function deriveContentProfile(input: {
  content: ContentConfig;
  capabilities: CapabilityConfig;
  assets: readonly { role: AssetRole }[];
}): ContentProfile {
  const content = ContentConfigSchema.parse(input.content);
  const capabilities = CapabilityConfigSchema.parse(input.capabilities);
  const assets = AssetRolesSchema.parse(input.assets.map(({ role }) => ({ role })));
  const detailPresence: Record<keyof ContentConfig["details"], boolean> = {
    dressCode: content.details.dressCode !== undefined,
    reservedColors: content.details.reservedColors !== undefined,
    gifts: content.details.gifts !== undefined,
    note: Boolean(content.details.note?.trim()),
  };

  return ContentProfileSchema.parse({
    momentCount: content.moments.length,
    narrativeRoles: NARRATIVE_ROLES.filter((role) => content.narrative[role] !== undefined),
    ...(content.narrative.transition?.target ? { transitionTarget: content.narrative.transition.target } : {}),
    detailKinds: DETAIL_KINDS.filter((kind) => detailPresence[kind]),
    hasHeroMedia: assets.some((asset) => asset.role === "hero"),
    galleryCount: assets.filter((asset) => asset.role === "gallery").length,
    capabilities: (Object.keys(capabilityFields) as Array<keyof CapabilityConfig>)
      .filter((field) => capabilities[field] !== undefined).map((field) => capabilityFields[field]),
    hasVenueMap: content.moments.some((moment) => moment.venue.map !== undefined),
    hasFooter: Boolean(content.footer?.message?.trim() || content.footer?.hashtag?.trim()),
  });
}
