"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  approveInvitationConfigV1,
  generateInvitationConfigV1,
  publishApprovedInvitationConfigV1,
} from "@/invitations/runtime/actions";
import type { RuntimeLifecycleState } from "@/invitations/runtime/lifecycle";

const labels: Record<RuntimeLifecycleState, string> = {
  empty: "Sin generar",
  generated: "Generada",
  approved: "Aprobada",
  stale: "Desactualizada",
  published: "Publicada",
};

export function RuntimeActions({
  projectId,
  productionBlocked = false,
  publicSlug,
  hasRuntimeDraft,
  hasPublishedRuntime,
  isEventPublished,
  lifecycle,
}: {
  projectId: string;
  productionBlocked?: boolean;
  publicSlug: string;
  hasRuntimeDraft: boolean;
  hasPublishedRuntime: boolean;
  isEventPublished: boolean;
  lifecycle: RuntimeLifecycleState;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const isPublic = hasPublishedRuntime && isEventPublished;

  function run(action: () => Promise<{ success: boolean; error?: string }>, successMessage: string) {
    startTransition(async () => {
      setMessage(null);
      const result = await action();
      setMessage(result.success ? successMessage : result.error ?? "No fue posible completar la acción.");
      router.refresh();
    });
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-2 py-1 text-[11px] font-medium ${lifecycle === "stale" ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" : lifecycle === "published" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"}`}>
          {labels[lifecycle]}
        </span>
        <button
          type="button"
          disabled={pending || productionBlocked}
          onClick={() => run(
            () => generateInvitationConfigV1(projectId),
            "Configuración generada. Revísala antes de aprobar.",
          )}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
        >
          {pending ? "Procesando…" : lifecycle === "stale" ? "Regenerar configuración" : hasRuntimeDraft ? "Generar nueva versión" : "Generar configuración"}
        </button>
        {hasRuntimeDraft && lifecycle !== "empty" ? (
          <a href={`/admin/projects/${projectId}/runtime-preview`} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">
            Previsualizar configuración
          </a>
        ) : null}
        {lifecycle === "generated" ? (
          <button
            type="button"
            disabled={pending || productionBlocked}
            onClick={() => run(
              () => approveInvitationConfigV1(projectId),
              "Configuración aprobada. Ya puede publicarse.",
            )}
            className="rounded-md border border-zinc-900 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-zinc-100"
          >
            Aprobar esta configuración
          </button>
        ) : null}
        {lifecycle === "approved" ? (
          <button
            type="button"
            disabled={pending || productionBlocked}
            onClick={() => run(
              () => publishApprovedInvitationConfigV1(projectId),
              "La configuración aprobada quedó publicada.",
            )}
            className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            Publicar configuración aprobada
          </button>
        ) : null}
        {isPublic ? (
          <a href={`/${publicSlug}`} target="_blank" rel="noreferrer" className="rounded-md border border-emerald-600 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Abrir /{publicSlug}
          </a>
        ) : null}
      </div>
      {lifecycle === "stale" ? <p className="text-xs text-amber-700 dark:text-amber-300">Cambió una fuente canónica después de generar o aprobar. Regenera antes de continuar.</p> : null}
      {message ? <p role="status" className="text-xs text-zinc-500">{message}</p> : null}
    </div>
  );
}
