import type { AuthoredRuntimeDraft, AuthoredRuntimePublished } from "./authoredConfig";
import { authoredTemplateFor } from "../templates/registry";
import type { InvitationGuest, RuntimeInvitationData, SharedRuntimeResolvedAsset } from "./types";

/** Projects an authored document with the `project` of its exact registered release. */
export function renderRuntimeConfig(input: {
  config: AuthoredRuntimeDraft | AuthoredRuntimePublished;
  assets: SharedRuntimeResolvedAsset[];
  guest?: InvitationGuest | null;
}): RuntimeInvitationData {
  const definition = authoredTemplateFor(input.config);
  if (!definition) throw new Error("Unsupported authored runtime release");
  return (definition.project as (projection: typeof input) => RuntimeInvitationData)(input);
}
