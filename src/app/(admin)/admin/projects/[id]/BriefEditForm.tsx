"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProjectBrief } from "@/lib/actions/create-project";

export function BriefEditForm({
  projectId,
  brief,
  defaultTitle,
  defaultSummary,
  expectedRevision,
}: {
  projectId: string;
  brief: { revision: number } | null;
  defaultTitle: string;
  defaultSummary: string;
  expectedRevision: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(defaultTitle);
  const [summary, setSummary] = useState(defaultSummary);

  function handleSave() {
    if (!title.trim() || !summary.trim()) {
      setError("Título y resumen son requeridos");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await updateProjectBrief(projectId, {
        title: title.trim(),
        summary: summary.trim(),
        content: {},
        expectedRevision,
      });
      if (!result.success) {
        // Revision conflicts surface as-is so the admin reloads the workspace.
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSave();
      }}
      className="mt-3 grid gap-3"
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Título del brief"
        maxLength={200}
        aria-label="Título del brief"
        className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
        required
      />
      <textarea
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        placeholder="Resumen del brief"
        maxLength={2000}
        rows={3}
        aria-label="Resumen del brief"
        className="w-full rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
        required
      />
      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {isPending ? "Guardando…" : brief ? "Guardar brief" : "Crear brief"}
        </button>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </div>
    </form>
  );
}