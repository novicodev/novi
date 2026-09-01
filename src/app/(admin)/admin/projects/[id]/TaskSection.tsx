"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createProjectTask,
  deleteProjectTask,
  updateProjectTask,
} from "@/lib/actions/project-tasks";
import type { ProjectTaskRow } from "@/lib/actions/project-tasks";

const TASK_STATUSES = ["pending", "in_progress", "done", "cancelled"] as const;
const TASK_STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  in_progress: "En progreso",
  done: "Completada",
  cancelled: "Cancelada",
};

/**
 * MVP assignee rendering (verify WARNING-1): the app has no user catalog, so
 * a set assignee shows a stable SHORT identifier (first 8 chars of the uuid)
 * and a null assignee renders "Sin asignar". The raw uuid is never rendered.
 * Deleted/unavailable-user resolution is a documented future requirement
 * (ADR-0009) — it needs a user catalog the MVP deliberately does not ship.
 */
export function assigneeLabel(assigneeUserId: string | null): string {
  if (!assigneeUserId) return "Sin asignar";
  return `Responsable: ${assigneeUserId.slice(0, 8)}`;
}

/**
 * Admin task section: list + create + filter by status/assignee + status
 * transitions. Tasks are lightweight and informational — no RBAC, no comments
 * (a spec non-goal). Every change is recorded in the activity feed by the
 * server action.
 */
export function TaskSection({
  projectId,
  initialTasks,
  initialAssignees,
}: {
  projectId: string;
  initialTasks: ProjectTaskRow[];
  initialAssignees: string[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeUserId, setAssigneeUserId] = useState("");

  // Filter state
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("El título es requerido");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createProjectTask({
        projectId,
        title: title.trim(),
        description: description.trim() || null,
        assigneeUserId: assigneeUserId || null,
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      setTitle("");
      setDescription("");
      setAssigneeUserId("");
      router.refresh();
    });
  }

  function handleStatus(task: ProjectTaskRow, status: string) {
    setError(null);
    startTransition(async () => {
      const result = await updateProjectTask(projectId, task.id, { status });
      if (!result.success) setError(result.error);
      router.refresh();
    });
  }

  function handleDelete(task: ProjectTaskRow) {
    setError(null);
    startTransition(async () => {
      const result = await deleteProjectTask(projectId, task.id);
      if (!result.success) setError(result.error);
      router.refresh();
    });
  }

  const filtered = initialTasks.filter((t) => {
    if (statusFilter && t.status !== statusFilter) return false;
    if (assigneeFilter === "unassigned" && t.assignee_user_id !== null) return false;
    if (assigneeFilter && assigneeFilter !== "unassigned" && t.assignee_user_id !== assigneeFilter)
      return false;
    return true;
  });

  return (
    <div>
      <form onSubmit={handleCreate} className="mt-3 grid gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título de la tarea"
          maxLength={200}
          aria-label="Título de la tarea"
          className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          required
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Descripción (opcional)"
          maxLength={2000}
          rows={2}
          aria-label="Descripción de la tarea"
          className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
        />
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={assigneeUserId}
            onChange={(e) => setAssigneeUserId(e.target.value)}
            aria-label="Asignar a"
            className="rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          >
            <option value="">Sin asignar</option>
            {initialAssignees.map((uid) => (
              <option key={uid} value={uid}>
                {assigneeLabel(uid)}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {isPending ? "Creando…" : "Crear tarea"}
          </button>
        </div>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </form>

      {/* Filters */}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filtrar por estado"
          className="rounded-md border px-3 py-1.5 text-xs dark:bg-zinc-900 dark:border-zinc-700"
        >
          <option value="">Todos los estados</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {TASK_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <select
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          aria-label="Filtrar por responsable"
          className="rounded-md border px-3 py-1.5 text-xs dark:bg-zinc-900 dark:border-zinc-700"
        >
          <option value="">Todos los responsables</option>
          <option value="unassigned">Sin asignar</option>
          {initialAssignees.map((uid) => (
            <option key={uid} value={uid}>
              {assigneeLabel(uid)}
            </option>
          ))}
        </select>
      </div>

      {/* Task list */}
      {filtered.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed p-6 text-center">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {initialTasks.length === 0
              ? "No hay tareas para este proyecto."
              : "No hay tareas que coincidan con los filtros."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((task) => (
            <li
              key={task.id}
              className="rounded-md border bg-zinc-50 p-4 dark:bg-zinc-900 dark:border-zinc-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{task.title}</p>
                  {task.description ? (
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                      {task.description}
                    </p>
                  ) : null}
                  <p className="mt-1 text-xs text-zinc-400">
                    {assigneeLabel(task.assignee_user_id)}
                  </p>
                </div>
                <span className="inline-flex rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  {TASK_STATUS_LABELS[task.status] ?? task.status}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  value={task.status}
                  onChange={(e) => handleStatus(task, e.target.value)}
                  disabled={isPending}
                  aria-label="Cambiar estado"
                  className="rounded-md border px-2 py-1 text-xs dark:bg-zinc-900 dark:border-zinc-700"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleDelete(task)}
                  disabled={isPending}
                  className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
