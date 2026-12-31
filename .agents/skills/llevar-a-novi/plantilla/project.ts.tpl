import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { __Pascal__Draft, __Pascal__Published } from "./schema";

export type __Pascal__InvitationData = Omit<__Pascal__Published, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function project__Pascal__(input: {
  config: __Pascal__Draft | __Pascal__Published;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): __Pascal__InvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
