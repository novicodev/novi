import type { AuthoredRuntimeDraft, AuthoredRuntimePublished } from "./authoredConfig";
import { renderInvitationConfigV1 } from "./renderInvitationConfigV1";
import { projectRosa } from "../implementations/rosa-ceremonial/v1/project";
import { isInvitationConfigV1, isRosaDocument, type InvitationGuest, type RuntimeInvitationData, type SharedRuntimeResolvedAsset } from "./types";

export function renderRuntimeConfig(input: {
  config: AuthoredRuntimeDraft | AuthoredRuntimePublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): RuntimeInvitationData {
  if (isRosaDocument(input.config)) return projectRosa({ ...input, config: input.config });
  if (isInvitationConfigV1(input.config)) return renderInvitationConfigV1({ ...input, config: input.config });
  throw new Error("Unsupported authored runtime release");
}
