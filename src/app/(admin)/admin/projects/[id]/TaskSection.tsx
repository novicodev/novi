"use client";

import { useState, useTransition, useEffect, useRef } from "react";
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

export function assigneeLabel(assigneeUserId: string | null): string {
  if (!assigneeUserId) return "Sin asignar";
  return `Responsable: ${assigneeUserId.slice(0, 8)}`;
}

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
  const [toast, setToast] = useState<string | null>(null);

  // Optimistic local tasks — sync from server prop
  const [tasks, setTasks] = useState<ProjectTaskRow[]>(initialTasks);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional prop sync on navigation/refresh
  useEffect(() => setTasks(initialTasks), [initialTasks]);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeUserId, setAssigneeUserId] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("");

  useEffect(() => {
    if (showForm) titleRef.current?.focus();
  }, [showForm]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  function handleCreate(e?: React.FormEvent) {
    e?.preventDefault();
    if (!title.trim()) {
      setError("El título es requerido");
      return;
    }
    setError(null);
    const optimistic: ProjectTaskRow = {
      id: `optimistic-${Date.now()}`,
      project_id: projectId,
      title: title.trim(),
      description: description.trim() || null,
      status: "pending",
      assignee_user_id: assigneeUserId || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const prevTasks = tasks;
    setTasks((t) => [...t, optimistic]);
    setTitle("");
    setDescription("");
    // keep assignee
    setShowForm(false);
    setToast("Tarea creada");
    startTransition(async () => {
      const result = await createProjectTask({
        projectId,
        title: optimistic.title,
        description: optimistic.description,
        assigneeUserId: optimistic.assignee_user_id,
      });
      if (!result.success) {
        setTasks(prevTasks);
        setError(result.error);
        setToast(null);
        setShowForm(true);
        return;
      }
      router.refresh();
    });
  }

  function handleToggleDone(task: ProjectTaskRow) {
    const nextStatus = task.status === "done" ? "pending" : "done";
    const prev = tasks;
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status: nextStatus as ProjectTaskRow["status"] } : t)));
    setToast(nextStatus === "done" ? "Tarea completada ✓" : "Tarea reabierta");
    startTransition(async () => {
      const result = await updateProjectTask(projectId, task.id, { status: nextStatus });
      if (!result.success) {
        setTasks(prev);
        setError(result.error);
      } else router.refresh();
    });
  }

  function handleStatus(task: ProjectTaskRow, status: string) {
    setError(null);
    const prev = tasks;
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status: status as ProjectTaskRow["status"] } : t)));
    startTransition(async () => {
      const result = await updateProjectTask(projectId, task.id, { status });
      if (!result.success) {
        setTasks(prev);
        setError(result.error);
      }
      router.refresh();
    });
  }

  function handleDelete(task: ProjectTaskRow) {
    setError(null);
    const prev = tasks;
    setTasks((ts) => ts.filter((t) => t.id !== task.id));
    setToast("Tarea eliminada");
    startTransition(async () => {
      const result = await deleteProjectTask(projectId, task.id);
      if (!result.success) {
        setTasks(prev);
        setError(result.error);
        setToast(null);
      }
      router.refresh();
    });
  }

  const filtered = tasks.filter((t) => {
    if (statusFilter && t.status !== statusFilter) return false;
    if (assigneeFilter === "unassigned" && t.assignee_user_id !== null) return false;
    if (assigneeFilter && assigneeFilter !== "unassigned" && t.assignee_user_id !== assigneeFilter) return false;
    return true;
  });

  return (
    <div>
      {/* Big CTA */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900"
        >
          <span className="text-base leading-none">+</span> Nueva tarea
        </button>
        <span className="text-xs text-zinc-500">{tasks.length} tareas · {tasks.filter((t) => t.status === "done").length} completadas</span>
      </div>

      {toast && (
        <div className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:ring-emerald-900">
          {toast}
        </div>
      )}
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="mt-4 rounded-xl border bg-zinc-50 p-4 dark:bg-zinc-900 dark:border-zinc-800"
          onKeyDown={(ev) => {
            if (ev.key === "Escape") {
              ev.preventDefault();
              setShowForm(false);
              setError(null);
            }
          }}
        >
          <p className="text-xs font-semibold">Nueva tarea</p>
          <input
            ref={titleRef}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título de la tarea *"
            maxLength={200}
            aria-label="Título de la tarea"
            className="mt-3 w-full rounded-xl border bg-white px-3 py-2.5 text-sm dark:bg-zinc-950 dark:border-zinc-700"
            required
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && !ev.shiftKey) {
                ev.preventDefault();
                handleCreate();
              }
            }}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descripción (opcional)"
            maxLength={2000}
            rows={2}
            aria-label="Descripción de la tarea"
            className="mt-3 w-full rounded-xl border bg-white px-3 py-2.5 text-sm dark:bg-zinc-950 dark:border-zinc-700"
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) {
                ev.preventDefault();
                handleCreate();
              }
              if (ev.key === "Escape") {
                ev.preventDefault();
                setShowForm(false);
              }
            }}
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select
              value={assigneeUserId}
              onChange={(e) => setAssigneeUserId(e.target.value)}
              aria-label="Asignar a"
              className="rounded-xl border bg-white px-3 py-2.5 text-sm dark:bg-zinc-950 dark:border-zinc-700"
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
              className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
            >
              {isPending ? "Creando…" : "Crear tarea (Enter)"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setError(null);
              }}
              className="rounded-xl border bg-white px-4 py-2.5 text-sm dark:bg-zinc-950 dark:border-zinc-700"
            >
              Cancelar (Esc)
            </button>
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">Enter crea · Esc cancela · ⌘+Enter desde descripción</p>
        </form>
      )}

      {/* Filters */}
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filtrar por estado"
          className="rounded-xl border bg-white px-3 py-2 text-xs dark:bg-zinc-900 dark:border-zinc-700"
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
          className="rounded-xl border bg-white px-3 py-2 text-xs dark:bg-zinc-900 dark:border-zinc-700"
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

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed p-8 text-center dark:border-zinc-800">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {tasks.length === 0 ? "No hay tareas aún. Crea la primera con “+ Nueva tarea”." : "No hay tareas que coincidan con los filtros."}
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {filtered.map((task) => {
            const isDone = task.status === "done";
            const isOptimistic = task.id.startsWith("optimistic-");
            return (
              <li
                key={task.id}
                className={`flex items-start gap-3 rounded-xl border p-3 transition dark:border-zinc-800 ${isDone ? "bg-zinc-50 opacity-80 dark:bg-zinc-900/60" : "bg-white dark:bg-zinc-900"} ${isOptimistic ? "opacity-60" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => handleToggleDone(task)}
                  disabled={isPending || isOptimistic}
                  aria-label={isDone ? "Reabrir tarea" : "Completar tarea"}
                  className="mt-1 h-5 w-5 shrink-0 rounded border-zinc-300 accent-zinc-900 dark:accent-white"
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${isDone ? "line-through text-zinc-500" : ""}`}>{task.title}</p>
                  {task.description ? (
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{task.description}</p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-zinc-400">{assigneeLabel(task.assignee_user_id)} · {TASK_STATUS_LABELS[task.status]}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <select
                    value={task.status}
                    onChange={(e) => handleStatus(task, e.target.value)}
                    disabled={isPending || isOptimistic}
                    aria-label="Cambiar estado"
                    className="rounded-lg border bg-white px-2 py-1 text-xs dark:bg-zinc-950 dark:border-zinc-700"
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => handleDelete(task)}
                    disabled={isPending || isOptimistic}
                    className="rounded-lg border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:hover:bg-red-950/30"
                  >
                    ×
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
