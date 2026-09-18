import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { PublishedInvitationDataSchema } from "@/invitations/runtime/schema";
import { hasRuntimeRelease } from "@/invitations/runtime/registry";
import { isLegacyRuntimeDocument } from "@/invitations/runtime/types";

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

  const parsed = PublishedInvitationDataSchema.safeParse(event.runtime_draft);
  if (!parsed.success || !isLegacyRuntimeDocument(parsed.data) || !hasRuntimeRelease(parsed.data.release)) notFound();

  return <InvitationRuntime data={{ ...parsed.data, guest: null }} />;
}
