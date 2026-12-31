import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { OlivoDraft, OlivoPublished } from "./schema";

export type OlivoInvitationData = Omit<OlivoPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectOlivo(input: {
  config: OlivoDraft | OlivoPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): OlivoInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
