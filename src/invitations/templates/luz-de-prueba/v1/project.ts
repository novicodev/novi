import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { LuzDePruebaDraft, LuzDePruebaPublished } from "./schema";

export type LuzDePruebaInvitationData = Omit<LuzDePruebaPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectLuzDePrueba(input: {
  config: LuzDePruebaDraft | LuzDePruebaPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): LuzDePruebaInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
