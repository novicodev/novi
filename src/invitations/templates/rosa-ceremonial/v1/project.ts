import { resolveRosaPresentation } from "./presentation";
import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { RosaDraft, RosaPublished } from "./schema";

export type RosaInvitationData = Omit<RosaPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
  presentation: ReturnType<typeof resolveRosaPresentation>;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectRosa(input: {
  config: RosaDraft | RosaPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): RosaInvitationData {
  return { ...input.config, presentation: resolveRosaPresentation(input.assets.some((asset) => asset.role === "hero"), input.config.design.countdownVariant), assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
