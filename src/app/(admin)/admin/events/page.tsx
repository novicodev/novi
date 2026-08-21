import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getTemplate } from "@/templates/registry";
import { CreateEventButton } from "./CreateEventButton";

export const dynamic = "force-dynamic";

function StatusBadge({ status }: { status: string }) {
  const isPublished = status === "published";
  return (
    <span
      className={
        isPublished
          ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
          : "inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      }
    >
      {isPublished ? "published" : "draft"}
    </span>
  );
}

export default async function AdminEventsPage() {
  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return (
      <div className="rounded-lg border bg-white p-6 dark:bg-zinc-950 dark:border-zinc-800">
        <p className="text-sm text-zinc-500">
          Supabase no configurado. Define NEXT_PUBLIC_SUPABASE_URL y
          NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.
        </p>
      </div>
    );
  }

  const { data: events, error } = await supabase
    .from("events")
    .select("id, slug, name, status, template, updated_at")
    .order("updated_at", { ascending: false });

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">
          Error al cargar eventos: {error.message}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Eventos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Gestiona tus invitaciones. Crea un evento en draft y publícalo cuando
            esté listo.
          </p>
        </div>
        <CreateEventButton />
      </div>

      {!events || events.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Aún no hay eventos. Crea el primero para comenzar.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-white dark:bg-zinc-950 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="border-b bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Nombre
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Slug
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Template
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Estado
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Actualizado
                </th>
                <th className="px-4 py-3 text-right font-medium text-zinc-600 dark:text-zinc-400">
                  Acción
                </th>
              </tr>
            </thead>
            <tbody className="divide-y dark:divide-zinc-800">
              {events.map((ev) => {
                const templateId = (ev as { template?: string }).template ?? "";
                const templateName = getTemplate(templateId)?.name ?? templateId;
                return (
                <tr key={ev.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                  <td className="px-4 py-3 font-medium">{ev.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                    /{ev.slug}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
                      {templateName}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ev.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-zinc-500">
                    {new Date(ev.updated_at).toLocaleString("es-MX")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/events/${ev.id}/edit`}
                      className="inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                    >
                      Editar
                    </Link>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
