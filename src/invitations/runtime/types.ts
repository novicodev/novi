export const RUNTIME_CAPABILITIES = [
  "countdown",
  "guest-personalization",
  "music",
  "rsvp-whatsapp",
  "venue-map",
] as const;

export type RuntimeCapability = (typeof RUNTIME_CAPABILITIES)[number];

/**
 * Immutable identity of the code that renders one published invitation.
 *
 * Policy:
 * - a release is resolved by the exact `implementationKey@version` pair;
 * - there is no implicit "latest" fallback;
 * - changing implementation code incompatibly requires a new version;
 * - publishing snapshots the release together with the runtime document.
 */
export type RuntimeRelease = {
  implementationKey: string;
  version: number;
};

export type InvitationEvent = {
  slug: string;
  name: string;
  type: string;
  startsAt: string;
  timeZone: string;
  venue: {
    name: string;
    address: string;
    directionsUrl?: string | null;
    mapEmbedUrl?: string | null;
  };
};

export type InvitationContent = {
  hero: {
    eyebrow?: string | null;
    kicker?: string | null;
    title: string;
    protagonist: string;
    venueLabel?: string | null;
  };
  invitation: {
    hostLabel?: string | null;
    hosts?: string | null;
    invitationLine?: string | null;
    heading?: string | null;
    paragraphs: string[];
    signature?: string | null;
  };
  details: Array<{
    id: string;
    title: string;
    body: string;
    colors?: string[];
  }>;
  footer?: {
    hashtag?: string | null;
    message?: string | null;
  } | null;
};

export type InvitationAsset = {
  id: string;
  kind: "hero" | "gallery" | "decoration";
  src: string;
  alt: string;
};

export type InvitationGuest = {
  name: string;
  treatment?: string | null;
};

export type InvitationRsvp = {
  channel: "whatsapp";
  phone: string;
  message: string;
  deadline?: string | null;
};

export type InvitationMusic = {
  src: string;
  title: string;
  artist?: string | null;
};

/** Runtime-facing data only. It deliberately contains no layout/editor state. */
export type InvitationData = {
  release: RuntimeRelease;
  event: InvitationEvent;
  content: InvitationContent;
  assets: InvitationAsset[];
  guest: InvitationGuest | null;
  capabilities: RuntimeCapability[];
  rsvp: InvitationRsvp | null;
  music: InvitationMusic | null;
};

/** Stored in events.published_runtime; guest identity is resolved per request. */
export type PublishedInvitationData = Omit<InvitationData, "guest">;
