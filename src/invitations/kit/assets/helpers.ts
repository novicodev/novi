import type { InvitationAsset } from "@/invitations/runtime/types";

export function assetsByKind(
  assets: readonly InvitationAsset[],
  kind: InvitationAsset["kind"],
): InvitationAsset[] {
  return assets.filter((asset) => asset.kind === kind);
}

export function assetById(
  assets: readonly InvitationAsset[],
  id: string,
): InvitationAsset | null {
  return assets.find((asset) => asset.id === id) ?? null;
}
