"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buildAndSaveRuntimeDraft, publishRuntimeInvitation } from "@/invitations/runtime/actions";
import { runtimeReleaseOptions } from "@/invitations/runtime/registry";
import type { RuntimeRelease } from "@/invitations/runtime/types";

export function RuntimeActions({
  projectId,
  eventId,
  hasRuntimeDraft,
  hasPublishedRuntime,
  initialRelease,
}: {
  projectId: string;
  eventId: string;
  hasRuntimeDraft: boolean;
  hasPublishedRuntime: boolean;
  initialRelease?: RuntimeRelease | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState(
    initialRelease
      ? `${initialRelease.implementationKey}@${initialRelease.version}`
      : `${runtimeReleaseOptions[0].release.implementationKey}@${runtimeReleaseOptions[0].release.version}`,
  );
  const selectedRelease = runtimeReleaseOptions.find(
    (option) => `${option.release.implementationKey}@${option.release.version}` === releaseId,
  )?.release;

  function run(action: () => Promise<{ success: boolean; error?: string }>) {
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      setMessage(result.success ? "Runtime actualizado." : result.error ?? "No fue posible actualizar el runtime.");
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
        Diseño
        <select
          value={releaseId}
          onChange={(event) => setReleaseId(event.target.value)}
          disabled={pending}
          className="rounded-md border bg-white px-2 py-1.5 text-xs dark:bg-zinc-950 dark:border-zinc-700"
        >
          {runtimeReleaseOptions.map((option) => {
            const id = `${option.release.implementationKey}@${option.release.version}`;
            return <option key={id} value={id}>{option.label}</option>;
          })}
        </select>
      </label>
      <button
        type="button"
        disabled={pending || !selectedRelease}
        onClick={() => selectedRelease && run(() => buildAndSaveRuntimeDraft(projectId, selectedRelease))}
        className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
      >
        {pending ? "Construyendo…" : hasRuntimeDraft ? "Regenerar borrador runtime" : "Construir borrador runtime"}
      </button>
      {hasRuntimeDraft ? (
        <a href={`/admin/projects/${projectId}/runtime-preview`} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">
          Previsualizar
        </a>
      ) : null}
      {hasRuntimeDraft ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => publishRuntimeInvitation(eventId))}
          className="rounded-md border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 disabled:opacity-50 dark:text-emerald-400"
        >
          {hasPublishedRuntime ? "Actualizar runtime publicado" : "Publicar runtime"}
        </button>
      ) : null}
      {hasPublishedRuntime ? <span className="text-xs text-emerald-700 dark:text-emerald-400">Runtime publicado</span> : null}
      {message ? <span role="status" className="text-xs text-zinc-500">{message}</span> : null}
    </div>
  );
}
