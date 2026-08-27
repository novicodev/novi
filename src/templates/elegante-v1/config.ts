import type { InvitationConfig } from "@/lib/validation/invitation";
import { defaultTheme } from "./theme";

/**
 * Default InvitationConfig for elegante-v1.
 * Mirrors basic-event-v1 structure (7 shared sections + 3-token theme +
 * blob-embedded config_version). Keep in sync with InvitationConfigSchema.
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
  },
  // Blob-embedded schema version — keep in sync with CURRENT_CONFIG_VERSION
  // (src/lib/validation/invitation.ts). New configs are born at current.
  config_version: 1,
};

/**
 * Ordered section ids for elegante-v1 — the same 7 shared sections as
 * basic-event-v1. The renderer iterates this order through this template's
 * compose adapters — adding a section requires appending here AND adding its
 * adapter in compose.tsx.
 */
export const renderOrder = [
  "hero",
  "countdown",
  "eventInfo",
  "gallery",
  "location",
  "rsvp",
  "footer",
] as const;

export type SectionId = (typeof renderOrder)[number];