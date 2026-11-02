import type { AuthoredRuntimeDraft, AuthoredRuntimePublished } from "./authoredConfig";
import { renderInvitationConfigV1 } from "./renderInvitationConfigV1";
import { projectXvRomantico } from "../templates/xv-romantico/v1/project";
import { projectRosa } from "../templates/rosa-ceremonial/v1/project";
import { projectLuz } from "../templates/luz-de-gracia/v1/project";
import { isInvitationConfigV1, isLuzDocument, isRosaDocument, isXvRomanticoDocument, type InvitationGuest, type RuntimeInvitationData, type SharedRuntimeResolvedAsset } from "./types";

export function renderRuntimeConfig(input: {
  config: AuthoredRuntimeDraft | AuthoredRuntimePublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): RuntimeInvitationData {
  if (isXvRomanticoDocument(input.config)) return projectXvRomantico({ ...input, config: input.config });
  if (isRosaDocument(input.config)) return projectRosa({ ...input, config: input.config });
  if (isLuzDocument(input.config)) return projectLuz({ ...input, config: input.config });
  if (isInvitationConfigV1(input.config)) return renderInvitationConfigV1({ ...input, config: input.config });
  throw new Error("Unsupported authored runtime release");
}
