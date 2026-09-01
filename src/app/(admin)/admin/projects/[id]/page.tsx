import Link from "next/link";
import { getProjectWorkspace } from "@/lib/actions/project-brief";
import { validTargets } from "@/lib/project-workspace/lifecycle";
import { ProjectStatusForm } from "./ProjectStatusForm";
import { BriefEditForm } from "./BriefEditForm";

export const dynamic = "force-dynamic";

interface Params {
  id: string;
}

export default async function ProjectWorkspacePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;

  // Single gated read: the action authenticates (pre-fetch admin gate) before
  // any data access and returns the empty brief state for pre-change projects.
  const result = await getProjectWorkspace(id);

  if (!result.success) {
    if (result.code === "NOT_FOUND") {
      return (
        <div className="rounded-lg border border-dashed bg-white p-12 text-center dark:bg-zinc-950 dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Proyecto no encontrado.
          </p>
          <Link
            href="/admin/projects"
            className="mt-4 inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white dark:bg-white dark:text-zinc-900"
          >
            ← Volver a proyectos
          </Link>
        </div>
      );
    }
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/30">
        <p className="text-sm text-red-700 dark:text-red-300">
          {result.error} {result.code ? `(${result.code})` : ""}
        </p>
      </div>
    );
  }

  const { project, event, brief, indicators } = result.data;
  const targets = validTargets(project.status);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/projects"
          className="text-sm text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          ← Proyectos
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          /{project.slug}
        </h1>
      </div>

      {/* Independent lifecycle indicators (project vs event publication) */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Estado del proyecto e invitación
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Estados independientes: aprobar el proyecto no publica la invitación,
          y publicar la invitación no aprueba el proyecto.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            Proyecto: {indicators.project.label}
          </span>
          <span className="inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {indicators.event.label}
          </span>
          {indicators.diverged ? (
            <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
              {indicators.project.status === "approved"
                ? "Aprobado pero la invitación aún no está publicada"
                : "Invitación publicada sin aprobación del proyecto"}
            </span>
          ) : null}
        </div>
      </section>

      {/* Status transition (server-validated lifecycle; no published target) */}
      {targets.length > 0 ? (
        <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            Avanzar ciclo
          </h2>
          <ProjectStatusForm
            projectId={project.id}
            targets={targets}
            currentLabel={indicators.project.label}
          />
        </section>
      ) : null}

      {/* Brief: empty state for pre-change projects, edit form otherwise */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Brief del proyecto
        </h2>
        {!brief ? (
          <div className="mt-3 rounded-md border border-dashed p-6 text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Este proyecto no tiene brief todavía. Guarda uno para comenzar; el
              brief no modifica las respuestas del evento ni la invitación.
            </p>
            <BriefEditForm
              projectId={project.id}
              brief={null}
              defaultTitle=""
              defaultSummary=""
              expectedRevision={0}
            />
          </div>
        ) : (
          <>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Título
                </dt>
                <dd className="mt-0.5 font-medium">{brief.title}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Revisión
                </dt>
                <dd className="mt-0.5 font-mono text-xs">#{brief.revision}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Resumen
                </dt>
                <dd className="mt-0.5">{brief.summary}</dd>
              </div>
            </dl>
            <BriefEditForm
              projectId={project.id}
              brief={brief}
              defaultTitle={brief.title ?? ""}
              defaultSummary={brief.summary ?? ""}
              expectedRevision={brief.revision}
            />
          </>
        )}
      </section>

      {/* Event reference (read-only — publication lives in the event editor) */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Evento
        </h2>
        {event ? (
          <div className="mt-2 text-sm">
            <p className="font-medium">{event.name}</p>
            <p className="font-mono text-xs text-zinc-500">/{event.slug}</p>
            <Link
              href={`/admin/events/${event.id}/edit`}
              className="mt-2 inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
            >
              Abrir editor de invitación
            </Link>
          </div>
        ) : (
          <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
            Este proyecto no tiene evento asociado.
          </p>
        )}
      </section>
    </div>
  );
}