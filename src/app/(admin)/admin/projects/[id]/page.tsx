import Link from "next/link";
import { getProjectWorkspace } from "@/lib/actions/project-brief";
import { validTargets } from "@/lib/project-workspace/lifecycle";
import { divergedBannerMessage } from "@/lib/project-workspace/indicators";
import { listProjectTasks } from "@/lib/actions/project-tasks";
import { listProjectActivity } from "@/lib/actions/project-activity";
import { listProjectAssets } from "@/lib/actions/project-assets";
import { listProjectImplementations } from "@/lib/actions/project-implementations";
import { ProjectStatusForm } from "./ProjectStatusForm";
import { BriefEditForm } from "./BriefEditForm";
import { TaskSection } from "./TaskSection";
import { AssetSection } from "./AssetSection";
import { ImplementationSection } from "./ImplementationSection";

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
  const bannerMessage = divergedBannerMessage(indicators);

  // Collaboration sections — each list action runs its own pre-fetch admin
  // gate (fail closed); failures render a per-section error state, never a
  // page crash.
  const [tasksResult, activityResult, assetsResult, implementationsResult] =
    await Promise.all([
      listProjectTasks(project.id),
      listProjectActivity(project.id, 100),
      listProjectAssets(project.id),
      listProjectImplementations(project.id),
    ]);

  const tasks = tasksResult.success ? tasksResult.data : [];
  const activity = activityResult.success ? activityResult.data : [];
  const assets = assetsResult.success ? assetsResult.data : [];
  const implementations = implementationsResult.success
    ? implementationsResult.data
    : [];

  // Distinct assignee ids across tasks for the assignee filter/create select.
  const assignees = Array.from(
    new Set(tasks.map((t) => t.assignee_user_id).filter((v): v is string => !!v)),
  );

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
          {bannerMessage ? (
            <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
              {bannerMessage}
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

      {/* Tasks — lightweight admin collaboration; every change is audited */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Tareas
        </h2>
        {tasksResult.success ? (
          <TaskSection
            projectId={project.id}
            initialTasks={tasks}
            initialAssignees={assignees}
          />
        ) : (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {tasksResult.error} ({tasksResult.code})
          </div>
        )}
      </section>

      {/* Activity — append-only audit log (newest first) */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Actividad
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Registro de auditoría de solo lectura: los cambios de tareas, brief y
          creación quedan anotados con actor y hora.
        </p>
        {activityResult.success ? (
          activity.length === 0 ? (
            <div className="mt-3 rounded-md border border-dashed p-6 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No hay actividad registrada para este proyecto todavía.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {activity.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-md border bg-zinc-50 p-3 text-sm dark:bg-zinc-900 dark:border-zinc-800"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-xs font-medium">
                      {entry.event_type}
                    </p>
                    <p className="font-mono text-xs text-zinc-400">
                      {new Date(entry.occurred_at).toLocaleString()}
                    </p>
                  </div>
                  {Object.keys(entry.metadata ?? {}).length > 0 ? (
                    <pre className="mt-1 overflow-x-auto text-xs text-zinc-500 dark:text-zinc-400">
                      {JSON.stringify(entry.metadata, null, 2)}
                    </pre>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {activityResult.error} ({activityResult.code})
          </div>
        )}
      </section>

      {/* Assets — project-contained uploads (path containment server-side) */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Archivos
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Imágenes y PDFs bajo el prefijo del proyecto; las rutas de la
          invitación ({`events/{eventId}/...`}) no se tocan.
        </p>
        {assetsResult.success ? (
          <AssetSection projectId={project.id} initialAssets={assets} />
        ) : (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {assetsResult.error} ({assetsResult.code})
          </div>
        )}
      </section>

      {/* Implementation metadata — descriptive only, no publication */}
      <section className="rounded-lg border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
          Implementación
        </h2>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Metadata descriptiva (astro/novi) — no publica ni cambia el estado
          del evento ni el enrutamiento público.
        </p>
        {implementationsResult.success ? (
          <ImplementationSection
            projectId={project.id}
            initialImplementations={implementations}
          />
        ) : (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {implementationsResult.error} ({implementationsResult.code})
          </div>
        )}
      </section>
    </div>
  );
}