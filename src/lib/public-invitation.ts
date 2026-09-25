import { InvitationConfigSchema, type InvitationConfig } from "@/lib/validation/invitation";
import { migrateConfig } from "@/lib/validation/migrations/invitationConfig";

/**
 * WU-6 public routing (sprint1-sales-machine): the `published_invitations`
 * view read boundary.
 *
 * A row of the public view, as an anon client selects it. `published_config`
 * is the gated snapshot (never invitation_config/draft_config); `template_key`
 * is the registry TemplateId (projects → templates.definition_ref, legacy
 * events → events.template).
 */
export interface PublishedInvitationRow {
  slug: string;
  published_config: unknown;
  published_runtime?: unknown;
  template_key: string | null;
  project_id: string | null;
  event_id: string | null;
  project_mode: string | null;
}

export type PublicInvitationPipeline = "legacy-template" | "shared-runtime";

/** Select from database-owned project mode, never from snapshot shape. */
export function resolvePublicInvitationPipeline(
  row: Pick<PublishedInvitationRow, "project_mode">,
): PublicInvitationPipeline | null {
  return row.project_mode === "legacy-template" || row.project_mode === "shared-runtime"
    ? row.project_mode
    : null;
}

/**
 * The single public read-boundary parse: migrate the gated published_config
 * blob forward, then PERMISSIVE-parse it (unknown keys stripped by Zod, a
 * hard-invalid blob rejected). Never throws — null means "this slug 404s".
 */
export function parsePublishedInvitationConfig(
  publishedConfig: unknown
): InvitationConfig | null {
  const { config } = migrateConfig(publishedConfig);
  const parsed = InvitationConfigSchema.safeParse(config);
  return parsed.success ? parsed.data : null;
}
