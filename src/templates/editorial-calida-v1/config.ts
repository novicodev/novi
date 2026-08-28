import type { InvitationConfig } from "@/lib/validation/invitation";
import { defaultTheme } from "./theme";

/**
 * Default InvitationConfig for editorial-calida-v1.
 * Mirrors basic-event-v1 structure but seeds editorial theme tokens
 * and optional intro/photoShare subsystems. Keep in sync with
 * InvitationConfigSchema (theme 11 tokens + intro/photoShare nullable).
 */
export const defaultConfig: InvitationConfig = {
  event: {
    name: "",
    slug: "",
    type: "event",
    date: null,
    time: null,
    location: null,
    description: null,
    protagonists: null,
  },
  hero: {
    title: "",
    subtitle: null,
    image: null,
  },
  countdown: {
    enabled: true,
    targetDate: null,
    title: null,
  },
  gallery: [],
  location: {
    name: null,
    address: null,
    mapsUrl: null,
    description: null,
  },
  rsvp: {
    enabled: true,
    text: null,
    whatsappNumber: null,
  },
  theme: {
    primaryColor: defaultTheme.primaryColor,
    secondaryColor: defaultTheme.secondaryColor,
    fontFamily: defaultTheme.fontFamily,
    bgPrimary: defaultTheme.bgPrimary,
    bgSurface: defaultTheme.bgSurface,
    textMain: defaultTheme.textMain,
    textMuted: defaultTheme.textMuted,
    brandPrimary: defaultTheme.brandPrimary,
    accentGold: defaultTheme.accentGold,
    accentBurgundy: defaultTheme.accentBurgundy,
    accentPink: defaultTheme.accentPink,
  },
  intro: {
    story: null,
    guestLabel: null,
  },
  photoShare: {
    url: null,
    pending: null,
  },
  // Blob-embedded schema version — keep in sync with CURRENT_CONFIG_VERSION
  // (src/lib/validation/invitation.ts). New configs are born at current.
  config_version: 1,
};

/**
 * Ordered section ids for editorial-calida-v1 (8 sections — spec pin).
 * The renderer iterates this order through this template's compose adapters —
 * adding a section requires appending here AND adding its adapter in compose.tsx.
 * `music` (index 6) is the shared MusicPlayer section — data-driven musicUrl.
 */
export const renderOrder = [
  "hero",
  "intro",
  "reserve",
  "location",
  "rsvp",
  "photoShare",
  "music",
  "footer",
] as const;

export type SectionId = (typeof renderOrder)[number];
