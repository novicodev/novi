import { notFound } from "next/navigation";
import { getAuthorizedClient } from "@/lib/auth/authorization";
import { listGuests } from "@/lib/actions/guests";
import { buildRsvpLinkForImplementation } from "@/lib/guest-rsvp/build-rsvp-link";
import { resolveSiteUrl } from "@/lib/validation/guests";
import type { GuestRow } from "@/lib/guest-rsvp/types";
import { MintGuestsForm } from "./MintGuestsForm";
import { CopyLinkButton } from "./CopyLinkButton";
import { GuestStatusToggle } from "./GuestStatusToggle";

export const dynamic = "force-dynamic";

type Params = { id: string };

interface GuestWithLink extends GuestRow {
  link: string;
}

const STATUS_STYLES: Record<string, string> = {
  pending:
    "inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  confirmed:
    "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  declined:
    "inline-flex rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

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

  const implementation = event.project_id
    ? (await supabase
        .from("project_invitation_implementations")
        .select("deployment_ref, route_ref")
        .eq("project_id", event.project_id)
        .eq("kind", "astro")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()).data
    : null;

  const result = await listGuests(id);
  if (!result.success) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">Error al cargar invitados: {result.error}</p>
      </div>
    );
  }

  const { guests, counts, slug } = result.data;
  const siteUrl = resolveSiteUrl();
  const rows: GuestWithLink[] = guests.map((guest) => ({
    ...guest,
    link: buildRsvpLinkForImplementation(siteUrl, slug, guest.token, implementation),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Invitados</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {event.name} — /{slug}
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <span className="inline-flex rounded-full bg-zinc-200 px-3 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          Pendientes: {counts.pending}
        </span>
        <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
          Confirmados: {counts.confirmed}
        </span>
        <span className="inline-flex rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-300">
          Declinados: {counts.declined}
        </span>
      </div>

      <MintGuestsForm eventId={event.id} />

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Aún no hay invitados. Crea los primeros con el formulario.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-white dark:bg-zinc-950 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="border-b bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">Nombre</th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">Contacto</th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">Estado</th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">Link</th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">Cambiar estado</th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-zinc-800">
              {rows.map((guest) => (
                <tr key={guest.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                  <td className="px-4 py-3 font-medium">{guest.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                    {guest.email ?? guest.phone ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={STATUS_STYLES[guest.status] ?? STATUS_STYLES.pending}>
                      {guest.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex min-w-[18rem] max-w-[32rem] flex-col gap-2">
                      <a
                        href={guest.link}
                        target="_blank"
                        rel="noreferrer"
                        className="max-w-full truncate font-mono text-xs text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
                        title={guest.link}
                      >
                        {guest.link}
                      </a>
                      <CopyLinkButton link={guest.link} name={guest.name} />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <GuestStatusToggle guestId={guest.id} status={guest.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
