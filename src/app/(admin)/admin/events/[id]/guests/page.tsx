import { notFound, redirect } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { loadEventGuestList } from "@/lib/guests/eventGuestList";
import { orderTabHref } from "@/lib/orders/orderTabs";
import { GuestManager } from "@/components/guests/GuestManager";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function AdminGuestsPage({ params }: { params: Promise<Params> }) {
  const { id } = await params;

  // Auth gate BEFORE any fetch (edit/page.tsx pattern): anon or non-admin
  // gets notFound() without ever querying guest PII.
  const supabase = await getAuthorizedClient();
  if (!supabase) notFound();

  const { data: event, error: eventError } = await supabase
    .from("events")
    .select("id, name, slug, project_id")
    .eq("id", id)
    .maybeSingle();
  if (eventError || !event) notFound();

  // Guests of an order live in its Invitados tab (#376); only events without a
  // project keep this page.
  if (event.project_id) redirect(orderTabHref(event.project_id, "invitados"));

  const list = await loadEventGuestList(id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Invitados</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {event.name} — /{event.slug}
        </p>
      </div>
      <GuestManager eventId={event.id} list={list} />
    </div>
  );
}
