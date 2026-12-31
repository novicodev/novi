import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { HastaLaMedianocheDraft, HastaLaMedianochePublished } from "./schema";

export type HastaLaMedianocheInvitationData = Omit<HastaLaMedianochePublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectHastaLaMedianoche(input: {
  config: HastaLaMedianocheDraft | HastaLaMedianochePublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): HastaLaMedianocheInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
