import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { AuthoredRuntimeDraftSchema } from "@/invitations/runtime/authoredConfig";
import { hasRuntimeRelease } from "@/invitations/runtime/registry";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { usesSimpleProduction } from "@/invitations/production/flag";
import { PublishBar } from "./PublishBar";

type Params = { id: string };

export const dynamic = "force-dynamic";

export default async function RuntimePreviewPage({ params }: { params: Promise<Params> }) {
  const supabase = await getAuthorizedClient();
  if (!supabase) notFound();
  const { id } = await params;
  const { data: event, error } = await supabase
    .from("events")
    .select("runtime_draft, runtime_revision, runtime_draft_stale, status, projects!inner(catalog_design_id)")
    .eq("project_id", id)
    .maybeSingle();
  if (error || !event) notFound();

  const parsed = AuthoredRuntimeDraftSchema.safeParse(event.runtime_draft);
  if (!parsed.success || !hasRuntimeRelease(parsed.data.release)) notFound();

  const assetIds = parsed.data.assets.map((asset) => asset.assetId);
  const { data: rows, error: assetsError } = assetIds.length
    ? await supabase
      .from("project_assets")
      .select("id, storage_path, purpose, usage_consent_at, asset_intent")
      .eq("project_id", id)
      .in("id", assetIds)
    : { data: [], error: null };
  if (assetsError || (rows?.length ?? 0) !== assetIds.length) notFound();

  const rowById = new Map((rows ?? []).map((row) => [row.id, row]));
  const paths = parsed.data.assets.map((asset) => {
    const row = rowById.get(asset.assetId);
    if (
      !row
      || row.purpose !== "invitation"
      || !row.usage_consent_at
      || row.asset_intent !== asset.role
    ) notFound();
    return row.storage_path;
  });
  const { data: signed, error: signedError } = paths.length
    ? await supabase.storage.from("project-assets").createSignedUrls(paths, 300)
    : { data: [], error: null };
  if (
    signedError
    || (signed?.length ?? 0) !== paths.length
    || signed?.some((asset) => !asset.signedUrl)
  ) notFound();

  const data = renderRuntimeConfig({
    config: parsed.data,
    assets: parsed.data.assets.map((asset, index) => ({
      path: `preview:${asset.assetId}`,
      role: asset.role,
      alt: asset.alt,
      src: signed![index].signedUrl!,
    })),
  });

  const design = (event.projects as { catalog_design_id: string | null } | { catalog_design_id: string | null }[] | null);
  const catalogDesignId = Array.isArray(design) ? design[0]?.catalog_design_id : design?.catalog_design_id;
  if (!usesSimpleProduction(catalogDesignId)) return <InvitationRuntime data={data} />;

  return (
    <>
      <PublishBar
        projectId={id}
        revision={event.runtime_revision}
        release={`${parsed.data.release.implementationKey}@${parsed.data.release.version}`}
        stale={event.runtime_draft_stale}
        published={event.status === "published"}
      />
      <InvitationRuntime data={data} />
    </>
  );
}
