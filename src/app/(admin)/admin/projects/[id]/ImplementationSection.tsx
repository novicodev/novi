"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createProjectImplementation,
  deleteProjectImplementation,
} from "@/lib/actions/project-implementations";
import type { ProjectImplementationRow } from "@/lib/actions/project-implementations";

const KINDS = ["astro", "novi"] as const;

/**
 * Admin implementation metadata section: list + create + delete. Descriptive
 * metadata only (kind + optional route/deployment refs) — no publication
 * behavior, no event/invitation/routing side effects.
 */
export function ImplementationSection({
  projectId,
  initialImplementations,
}: {
  projectId: string;
  initialImplementations: ProjectImplementationRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<string>("astro");
  const [routeRef, setRouteRef] = useState("");
  const [deploymentRef, setDeploymentRef] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createProjectImplementation({
        projectId,
        kind,
        routeRef: routeRef.trim() || null,
        deploymentRef: deploymentRef.trim() || null,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setRouteRef("");
      setDeploymentRef("");
      router.refresh();
    });
  }

  function handleDelete(impl: ProjectImplementationRow) {
    setError(null);
    startTransition(async () => {
      const result = await deleteProjectImplementation(projectId, impl.id);
      if (!result.success) setError(result.error);
      router.refresh();
    });
  }

  return (
    <div>
      <form onSubmit={handleCreate} className="mt-3 grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            aria-label="Tipo de implementación"
            className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <input
            value={routeRef}
            onChange={(e) => setRouteRef(e.target.value)}
            placeholder="Ruta pública (ej. /)"
            aria-label="Route ref"
            className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700 sm:w-56"
          />
          <input
            value={deploymentRef}
            onChange={(e) => setDeploymentRef(e.target.value)}
            placeholder="URL pública (https://…)"
            aria-label="Deployment ref"
            className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700 sm:w-56"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {isPending ? "Guardando…" : "Registrar implementación"}
          </button>
        </div>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </form>

      {initialImplementations.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed p-6 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            No hay metadata de implementación para este proyecto.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {initialImplementations.map((impl) => (
            <li
              key={impl.id}
              className="flex items-center justify-between gap-3 rounded-md border bg-zinc-50 p-3 text-sm dark:bg-zinc-900 dark:border-zinc-800"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  <span className="inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {impl.kind}
                  </span>
                </p>
                {impl.route_ref ? (
                  <p className="mt-1 font-mono text-xs text-zinc-400">
                    route: {impl.route_ref}
                  </p>
                ) : null}
                {impl.deployment_ref ? (
                  <p className="break-all font-mono text-xs text-zinc-400">
                    URL: {impl.deployment_ref}
                  </p>
                ) : null}
              </div>
              <button
                onClick={() => handleDelete(impl)}
                disabled={isPending}
                className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
              >
                Eliminar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
