import { resolveLuzPresentation } from "./presentation";
import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { LuzDraft, LuzPublished } from "./schema";

export type LuzInvitationData = Omit<LuzPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
  presentation: ReturnType<typeof resolveLuzPresentation>;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectLuz(input: {
  config: LuzDraft | LuzPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): LuzInvitationData {
  return {
    ...input.config,
    presentation: resolveLuzPresentation(),
    assets: input.assets,
    guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null,
  };
}
