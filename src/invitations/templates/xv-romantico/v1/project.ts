import { resolveXvRomanticoPresentation } from "./presentation";
import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { XvRomanticoDraft, XvRomanticoPublished } from "./schema";

export type XvRomanticoInvitationData = Omit<XvRomanticoPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
  presentation: ReturnType<typeof resolveXvRomanticoPresentation>;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectXvRomantico(input: {
  config: XvRomanticoDraft | XvRomanticoPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): XvRomanticoInvitationData {
  return { ...input.config, presentation: resolveXvRomanticoPresentation(input.config.design.countdownVariant), assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
