import type { InvitationConfig } from "@/lib/validation/invitation";
import { defaultTheme } from "./theme";

/**
 * Default InvitationConfig for editorial-calida-v1.
 * Mirrors basic-event-v1 structure but seeds editorial theme tokens
 * and optional intro/photoShare subsystems. Keep in sync with
 * InvitationConfigSchema (theme 7 tokens + intro/photoShare nullable).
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
  musicUrl: null,
};

/**
 * Ordered section ids for editorial-calida-v1.
 * Renderer factory iterates this order — adding a section
 * only requires appending here and adding its component under sections/.
 */
export const renderOrder = [
  "hero",
  "intro",
  "reserve",
  "location",
  "rsvp",
  "photoShare",
  "footer",
] as const;

export type SectionId = (typeof renderOrder)[number];
