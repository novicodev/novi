import type { InvitationConfig } from "@/lib/validation/invitation";
import { defaultTheme } from "./theme";

/**
 * Default InvitationConfig for basic-event-v1.
 * Used as seed for draft_config on createEvent and as fallback
 * when published_config is being validated.
 * Keep in sync with InvitationConfigSchema.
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
};

/**
 * Ordered section ids for basic-event-v1.
 * InvitationRenderer iterates this order — adding a section
 * only requires appending here and adding its component.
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
