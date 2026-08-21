import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { InvitationConfigSchema } from "@/lib/validation/invitation";
import { defaultConfig as basicDefaultConfig } from "@/templates/basic-event-v1/config";
import { defaultConfig as editorialDefaultConfig } from "@/templates/editorial-calida-v1/config";
import { EditorClientWrapper } from "./EditorClientWrapper";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function EditEventPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    notFound();
  }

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
    const fallbackBase =
      event.template === "editorial-calida-v1" ? editorialDefaultConfig : basicDefaultConfig;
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
