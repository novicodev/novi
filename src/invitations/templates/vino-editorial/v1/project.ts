import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { VinoEditorialDraft, VinoEditorialPublished } from "./schema";

export type VinoEditorialInvitationData = Omit<VinoEditorialPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectVinoEditorial(input: {
  config: VinoEditorialDraft | VinoEditorialPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): VinoEditorialInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
