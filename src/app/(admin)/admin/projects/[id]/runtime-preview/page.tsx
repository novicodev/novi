import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { SharedRuntimeDraftDocumentSchema } from "@/invitations/runtime/schema";
import { hasRuntimeRelease } from "@/invitations/runtime/registry";
import { isSharedRuntimeDocument } from "@/invitations/runtime/types";
import { resolveSharedRuntimeTheme } from "@/invitations/runtime/theme";

type Params = { id: string };

export const dynamic = "force-dynamic";

export default async function RuntimePreviewPage({ params }: { params: Promise<Params> }) {
  const supabase = await getAuthorizedClient();
  if (!supabase) notFound();
  const { id } = await params;
  const { data: event, error } = await supabase
    .from("events")
    .select("runtime_draft")
    .eq("project_id", id)
    .maybeSingle();
  if (error || !event) notFound();

  const parsed = SharedRuntimeDraftDocumentSchema.safeParse(event.runtime_draft);
  if (!parsed.success || !isSharedRuntimeDocument(parsed.data) || !hasRuntimeRelease(parsed.data.release)) notFound();

  return (
    <InvitationRuntime
      data={{
        ...parsed.data,
        assets: parsed.data.assets.map((asset) => ({ ...asset, path: asset.assetId, src: "" })),
        guest: null,
        rsvp: null,
        music: null,
        theme: resolveSharedRuntimeTheme({
          layoutKey: parsed.data.layoutKey,
          colorPalette: parsed.data.themeTokens.colorPalette,
          typography: parsed.data.themeTokens.typography,
          overrides: parsed.data.themeTokens.overrides,
        }),
      }}
    />
  );
}
