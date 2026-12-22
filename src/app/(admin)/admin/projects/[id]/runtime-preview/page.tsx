import { notFound } from "next/navigation";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { usesSimpleProduction } from "@/invitations/production/flag";
import { loadDraftPreview } from "@/invitations/production/loadDraftPreview";
import { PublishBar } from "./PublishBar";

type Params = { id: string };

export const dynamic = "force-dynamic";

export default async function RuntimePreviewPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;
  const preview = await loadDraftPreview(id);
  if (!preview) notFound();
  if (!usesSimpleProduction(preview.catalogDesignId)) return <InvitationRuntime data={preview.data} />;

  return (
    <>
      <PublishBar
        projectId={id}
        revision={preview.revision}
        release={preview.release}
        stale={preview.stale}
        published={preview.published}
      />
      <InvitationRuntime data={preview.data} />
    </>
  );
}
