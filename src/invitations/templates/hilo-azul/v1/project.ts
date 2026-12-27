import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { HiloAzulDraft, HiloAzulPublished } from "./schema";

export type HiloAzulInvitationData = Omit<HiloAzulPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectHiloAzul(input: {
  config: HiloAzulDraft | HiloAzulPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): HiloAzulInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
