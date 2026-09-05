"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buildAndSaveRuntimeDraft, publishRuntimeInvitation } from "@/invitations/runtime/actions";

export function RuntimeActions({
  projectId,
  eventId,
  hasRuntimeDraft,
  hasPublishedRuntime,
}: {
  projectId: string;
  eventId: string;
  hasRuntimeDraft: boolean;
  hasPublishedRuntime: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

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
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => buildAndSaveRuntimeDraft(projectId, { implementationKey: "catalina-xv", version: 1 }))}
        className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
      >
        {pending ? "Construyendo…" : hasRuntimeDraft ? "Regenerar borrador runtime" : "Construir borrador runtime"}
      </button>
      {hasRuntimeDraft ? (
        <a href={`/admin/projects/${projectId}/runtime-preview`} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">
          Previsualizar
        </a>
      ) : null}
      {hasRuntimeDraft && !hasPublishedRuntime ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => publishRuntimeInvitation(eventId))}
          className="rounded-md border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 disabled:opacity-50 dark:text-emerald-400"
        >
          Publicar runtime
        </button>
      ) : null}
      {hasPublishedRuntime ? <span className="text-xs text-emerald-700 dark:text-emerald-400">Runtime publicado</span> : null}
      {message ? <span role="status" className="text-xs text-zinc-500">{message}</span> : null}
    </div>
  );
}
