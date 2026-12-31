import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { ZapatillaDeCristalDraft, ZapatillaDeCristalPublished } from "./schema";

export type ZapatillaDeCristalInvitationData = Omit<ZapatillaDeCristalPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectZapatillaDeCristal(input: {
  config: ZapatillaDeCristalDraft | ZapatillaDeCristalPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): ZapatillaDeCristalInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
