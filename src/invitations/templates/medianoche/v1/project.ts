import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { MedianocheDraft, MedianochePublished } from "./schema";

export type MedianocheInvitationData = Omit<MedianochePublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectMedianoche(input: {
  config: MedianocheDraft | MedianochePublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): MedianocheInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
