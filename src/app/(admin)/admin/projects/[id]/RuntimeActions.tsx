"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buildAndPublishSharedRuntime } from "@/invitations/runtime/actions";

export function RuntimeActions({ projectId, publicSlug, hasRuntimeDraft, hasPublishedRuntime, isEventPublished }: {
  projectId: string;
  publicSlug: string;
  hasRuntimeDraft: boolean;
  hasPublishedRuntime: boolean;
  isEventPublished: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const isPublic = hasPublishedRuntime && isEventPublished;

  function publish() {
    startTransition(async () => {
      setMessage(null);
      const result = await buildAndPublishSharedRuntime(projectId);
      setMessage(result.success
        ? ["Invitación Shared Runtime publicada.", ...result.data.warnings].join(" ")
        : result.error ?? "No fue posible publicar la invitación.");
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending} onClick={publish} className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">
          {pending ? "Validando y publicando…" : hasPublishedRuntime ? "Reconstruir y actualizar publicación" : "Construir y publicar invitación"}
        </button>
        {hasRuntimeDraft ? <a href={`/admin/projects/${projectId}/runtime-preview`} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">Previsualizar snapshot</a> : null}
        {isPublic ? <a href={`/i/${publicSlug}`} target="_blank" rel="noreferrer" className="rounded-md border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">Abrir /i/{publicSlug}</a> : null}
      </div>
      {message ? <p role="status" className="text-xs text-zinc-500">{message}</p> : null}
    </div>
  );
}
