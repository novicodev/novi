import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { resolveWorkspaceIndicators } from "@/lib/project-workspace/indicators";

export const dynamic = "force-dynamic";

function ProjectStatusBadge({ status }: { status: string }) {
  const indicators = resolveWorkspaceIndicators(status, null);
  return (
    <span className="inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {indicators.project.label}
    </span>
  );
}

function EventStatusBadge({ status }: { status: string }) {
  const indicators = resolveWorkspaceIndicators("draft", status);
  return (
    <span
      className={
        status === "published"
          ? "inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
          : "inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
      }
    >
      {indicators.event.label}
    </span>
  );
}

export default async function AdminProjectsPage() {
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

  const [{ data: projects, error }, { data: events }] = await Promise.all([
    supabase
      .from("projects")
      .select("id, slug, status, updated_at")
      .order("updated_at", { ascending: false }),
    supabase.from("events").select("project_id, status").not("project_id", "is", null),
  ]);

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">
          Error al cargar proyectos: {error.message}
        </p>
      </div>
    );
  }

  // One event per project event in this MVP — map for indicator resolution.
  const eventByProject = new Map((events ?? []).map((ev) => [ev.project_id, ev.status]));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Proyectos</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            El ciclo de producción del proyecto y la publicación de la
            invitación son independientes: el estado del proyecto termina en
            &quot;Aprobado&quot; y la publicación pertenece al evento.
          </p>
        </div>
        <Link
          href="/admin/projects/new"
          className="inline-flex items-center rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
        >
          + Crear proyecto
        </Link>
      </div>

      {!projects || projects.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Aún no hay proyectos. Crea el primero para comenzar.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-white dark:bg-zinc-950 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead className="border-b bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-800">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Slug
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Proyecto
                </th>
                <th className="px-4 py-3 text-left font-medium text-zinc-600 dark:text-zinc-400">
                  Invitación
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
              {projects.map((project) => {
                const eventStatus = eventByProject.get(project.id) ?? null;
                return (
                  <tr key={project.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="px-4 py-3 font-mono text-xs text-zinc-500">
                      /{project.slug}
                    </td>
                    <td className="px-4 py-3">
                      <ProjectStatusBadge status={project.status} />
                    </td>
                    <td className="px-4 py-3">
                      {eventStatus ? (
                        <EventStatusBadge status={eventStatus} />
                      ) : (
                        <span className="text-xs text-zinc-400">Sin evento</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {new Date(project.updated_at).toLocaleString("es-MX")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                      >
                        Workspace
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