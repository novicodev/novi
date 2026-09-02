"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { transitionProjectStatus } from "@/lib/actions/project-brief";

export function ProjectStatusForm({
  projectId,
  targets,
  currentLabel,
}: {
  projectId: string;
  targets: string[];
  currentLabel: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleTransition(target: string) {
    setError(null);
    startTransition(async () => {
      const result = await transitionProjectStatus(projectId, target);
      if (!result.success) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  const labels: Record<string, string> = { ready: "Listo", in_progress: "En diseño", review: "En revisión", approved: "Aprobado" };
  return (
    <div className="mt-3">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">Estado actual: {currentLabel}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {targets.map((target) => (
          <button
            key={target}
            onClick={() => handleTransition(target)}
            disabled={isPending}
            className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            {isPending ? "Actualizando…" : `Avanzar a ${labels[target] ?? target} →`}
          </button>
        ))}
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </div>
    </div>
  );
}