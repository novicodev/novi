import type {
  InvitationConfigV1Draft,
  InvitationConfigV1Published,
} from "./invitationConfigV1";
import { projectNarrative } from "./narrative";
import { deriveContentProfile } from "./composition/contentProfile";
import { resolveSharedRuntimeTheme } from "./theme";
import type {
  InvitationGuest,
  SharedRuntimeInvitationData,
  SharedRuntimeResolvedAsset,
} from "./types";

import { renderDetails } from "./contentDetails";

/**
 * Renderer-only projection. It does not persist another configuration and it
 * never changes which draft was approved or published.
 */
export function renderInvitationConfigV1(input: {
  config: InvitationConfigV1Draft | InvitationConfigV1Published;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): SharedRuntimeInvitationData {
  const { config } = input;
  const capabilities = [
    config.capabilities.countdown ? "countdown" as const : null,
    config.capabilities.guestPersonalization ? "guest-personalization" as const : null,
    config.capabilities.whatsappRsvp ? "rsvp-whatsapp" as const : null,
  ].filter((value): value is "countdown" | "guest-personalization" | "rsvp-whatsapp" => value !== null);

  return {
    schemaVersion: 1,
    release: config.release,
    provenance: config.provenance,
    facts: config.publicFacts,
    content: {
      hero: config.content.hero,
      invitation: { paragraphs: [] },
      details: renderDetails(config.content.details),
      footer: config.content.footer,
    },
    capabilities,
    designPreferences: { mood: "editorial", density: "balanced", motion: "subtle" },
    resolvedDesignPlan: config.design.plan,
    layoutKey: config.design.composition.layoutKey,
    variants: config.design.composition.variants,
    themeTokens: config.design.theme,
    assets: input.assets,
    decorations: config.design.decorations,
    heroFocalPoint: config.design.composition.heroFocalPoint,
    moments: config.content.moments,
    narrative: projectNarrative(config.content.narrative),
    guest: input.guest ?? null,
    rsvp: config.capabilities.whatsappRsvp
      ? { channel: "whatsapp", ...config.capabilities.whatsappRsvp.payload }
      : null,
    music: null,
    theme: resolveSharedRuntimeTheme({
      layoutKey: config.design.composition.layoutKey,
      colorPalette: config.design.theme.colorPalette,
      typography: config.design.theme.typography,
      overrides: config.design.theme.overrides,
    }),
    compositionProfile: deriveContentProfile({
      content: config.content,
      capabilities: config.capabilities,
      assets: config.assets,
    }),
  };
}
