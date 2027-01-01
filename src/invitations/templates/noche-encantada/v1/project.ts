import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { NocheEncantadaDraft, NocheEncantadaPublished } from "./schema";

export type NocheEncantadaInvitationData = Omit<NocheEncantadaPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectNocheEncantada(input: {
  config: NocheEncantadaDraft | NocheEncantadaPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): NocheEncantadaInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
