import "server-only";

import type { ComponentProps } from "react";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import type { InvitationRuntime } from "../runtime/InvitationRuntime";
import { AuthoredRuntimeDraftSchema } from "../runtime/authoredConfig";
import { hasRuntimeRelease } from "../runtime/registry";
import { renderRuntimeConfig } from "../runtime/renderRuntimeConfig";

/** Long enough to reach the gallery and play the song of a preview left open for a while. */
const PREVIEW_SECONDS = 1800;

export type DraftPreview = {
  data: ComponentProps<typeof InvitationRuntime>["data"];
  /** `events.runtime_revision` read together with the draft being rendered. */
  revision: number;
  release: string;
  stale: boolean;
  published: boolean;
  catalogDesignId: string | null;
};

/**
 * Admin-only read of the saved draft with short-lived signed media, shared by
 * the full preview and the one embedded in the Diseño tab (#377). Null when
 * the visitor is not an admin or the draft cannot be rendered.
 */
export async function loadDraftPreview(projectId: string): Promise<DraftPreview | null> {
  const supabase = await getAuthorizedClient();
  if (!supabase) return null;
  const { data: event, error } = await supabase
    .from("events")
    .select("runtime_draft, runtime_revision, runtime_draft_stale, status, projects!inner(catalog_design_id)")
    .eq("project_id", projectId)
    .maybeSingle();
  if (error || !event) return null;

  const parsed = AuthoredRuntimeDraftSchema.safeParse(event.runtime_draft);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) return null;

  const assetIds = parsed.data.assets.map((asset) => asset.assetId);
  const { data: rows, error: assetsError } = assetIds.length
    ? await supabase
      .from("project_assets")
      .select("id, storage_path, purpose, usage_consent_at, asset_intent")
      .eq("project_id", projectId)
      .in("id", assetIds)
    : { data: [], error: null };
  if (assetsError || (rows?.length ?? 0) !== assetIds.length) return null;

  const rowById = new Map((rows ?? []).map((row) => [row.id, row]));
  const paths = parsed.data.assets.map((asset) => {
    const row = rowById.get(asset.assetId);
    if (
      !row
      || row.purpose !== "invitation"
      || !row.usage_consent_at
      || row.asset_intent !== asset.role
    ) return null;
    return row.storage_path;
  });
  const { data: signed, error: signedError } = paths.length
    ? await supabase.storage.from("project-assets").createSignedUrls(paths, PREVIEW_SECONDS)
    : { data: [], error: null };
  if (
    signedError
    || (signed?.length ?? 0) !== paths.length
    || signed?.some((asset) => !asset.signedUrl)
  ) return null;

  const data = renderRuntimeConfig({
    config: parsed.data,
    assets: parsed.data.assets.map((asset, index) => ({
      path: `preview:${asset.assetId}`,
      role: asset.role,
      alt: asset.alt,
      src: signed![index].signedUrl!,
    })),
  });

  const design = event.projects as { catalog_design_id: string | null } | { catalog_design_id: string | null }[] | null;
  return {
    data,
    revision: event.runtime_revision,
    release: `${parsed.data.release.implementationKey}@${parsed.data.release.version}`,
    stale: event.runtime_draft_stale,
    published: event.status === "published",
    catalogDesignId: (Array.isArray(design) ? design[0]?.catalog_design_id : design?.catalog_design_id) ?? null,
  };
}
