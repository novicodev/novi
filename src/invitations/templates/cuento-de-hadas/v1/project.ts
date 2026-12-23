import type { InvitationGuest, SharedRuntimeResolvedAsset } from "@/invitations/runtime/types";
import type { CuentoDeHadasDraft, CuentoDeHadasPublished } from "./schema";

export type CuentoDeHadasInvitationData = Omit<CuentoDeHadasPublished, "assets"> & {
  assets: SharedRuntimeResolvedAsset[];
  guest: InvitationGuest | null;
};

/** Identical document projection for signed private media and opaque public media. */
export function projectCuentoDeHadas(input: {
  config: CuentoDeHadasDraft | CuentoDeHadasPublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): CuentoDeHadasInvitationData {
  return { ...input.config, assets: input.assets, guest: input.config.capabilities.guestPersonalization ? input.guest ?? null : null };
}
