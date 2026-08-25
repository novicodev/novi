import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { getTemplate } from "@/templates/registry";
import { defaultConfig as basicDefaultConfig } from "@/templates/basic-event-v1/config";
import { EditorClientWrapper } from "./EditorClientWrapper";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function EditEventPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;

  // Auth gate BEFORE the fetch (CHAR-002 fix, defense in depth): anon or
  // non-admin gets null → notFound() without ever querying draft_config, so
  // the 404 payload cannot stream the draft (consistent with L23/L33 pattern).
  const supabase = await getAuthorizedClient();
  if (!supabase) notFound();

  const { data: event, error } = await supabase
    .from("events")
    .select("id, slug, name, template, status, draft_config, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !event) {
    notFound();
  }

  // Validate draft_config — fall back to defaultConfig merged with event identity
  // so the editor never crashes on corrupt/old draft_config
  const parsed = InvitationConfigSchema.safeParse(event.draft_config);
  let config = parsed.success ? parsed.data : null;

  if (!config) {
    const fallbackBase = getTemplate(event.template)?.defaultConfig ?? basicDefaultConfig;
    config = {
      ...fallbackBase,
      event: {
        ...fallbackBase.event,
        name: event.name ?? "",
        slug: event.slug ?? "",
        type: "event",
      },
    };
  } else {
    // Keep event.name/slug in sync with row for display — row is source of display name
    // but draft_config.event holds the invitation's copy (may diverge, that's expected)
    // Do not overwrite draft_config values silently; keep as-is
  }

  return (
    <EditorClientWrapper
      eventMeta={{ id: event.id, slug: event.slug, template: event.template }}
      initialConfig={config}
      eventName={event.name}
      eventStatus={event.status}
    />
  );
}
