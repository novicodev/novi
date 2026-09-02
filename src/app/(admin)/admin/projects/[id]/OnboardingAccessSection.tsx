"use client";

import { useState, useTransition } from "react";
import {
  createProjectOnboardingAccess,
  reopenProjectOnboarding,
  revokeProjectOnboarding,
  rotateProjectOnboarding,
  type ProjectOnboardingAccessRow,
} from "@/lib/actions/project-onboarding-admin";
import { formatRelative } from "@/lib/human-time";

function humanStatus(access: ProjectOnboardingAccessRow | null): string {
  if (!access) return "Sin enlace · Genera uno para invitar al cliente";
  if (access.status === "completed") return "Información recibida ✓";
  if (access.status === "revoked") return "Link revocado ⊘";
  if (access.status === "active") {
    const seen = access.last_used_at ? formatRelative(access.last_used_at) : "aún no visto";
    return `Esperando info del cliente · Visto ${seen}`;
  }
  return access.status;
}

export function OnboardingAccessSection({ projectId, initial }: { projectId: string; initial: ProjectOnboardingAccessRow | null }) {
  const [access, setAccess] = useState<ProjectOnboardingAccessRow | null>(initial);
  const [path, setPath] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fullUrl = path ? `${origin}${path}` : null;
  const whatsappUrl = fullUrl ? `https://wa.me/?text=${encodeURIComponent(`Hola, completa tu información aquí: ${fullUrl}`)}` : null;

  const run = (
    action: () => Promise<{ success: true; data: { revision: number; path?: string } } | { success: false; error: string }>,
    nextStatus: string
  ) =>
    startTransition(async () => {
      const result = await action();
      if (!result.success) return setMessage(result.error);
      setAccess((prev) => {
        if (!prev) return { status: nextStatus, revision: result.data.revision, last_used_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), completed_at: nextStatus === "completed" ? new Date().toISOString() : null, revoked_at: nextStatus === "revoked" ? new Date().toISOString() : null, rotated_at: null };
        return { ...prev, status: nextStatus, revision: result.data.revision, updated_at: new Date().toISOString(), ...(nextStatus === "completed" ? { completed_at: new Date().toISOString() } : {}), ...(nextStatus === "revoked" ? { revoked_at: new Date().toISOString() } : { revoked_at: null }), ...(nextStatus === "active" && result.data.path ? { rotated_at: new Date().toISOString(), completed_at: null, revoked_at: null } : {}) };
      });
      if (result.data.path) setPath(result.data.path);
      setMessage(nextStatus === "active" ? "Enlace listo." : nextStatus === "revoked" ? "Enlace revocado." : "Actualizado.");
      setConfirmAction(null);
    });

  const doCopy = async () => {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setMessage("Copiado al portapapeles.");
    } catch {
      setMessage(fullUrl);
    }
  };

  const needsConfirm = (name: string) => confirmAction === name;

  return (
    <div className="mt-3 space-y-3">
      <p className="text-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${!access ? "bg-zinc-300" : access.status === "active" ? "bg-amber-500" : access.status === "completed" ? "bg-emerald-500" : "bg-red-500"}`} />
          {humanStatus(access)}
        </span>
      </p>

      {access && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
          <span>Creado {formatRelative(access.created_at)}</span>
          {access.last_used_at && <span>Visto {formatRelative(access.last_used_at)}</span>}
          {access.completed_at && <span>Completado {formatRelative(access.completed_at)}</span>}
          {access.revoked_at && <span>Revocado {formatRelative(access.revoked_at)}</span>}
          {access.rotated_at && <span>Rotado {formatRelative(access.rotated_at)}</span>}
        </div>
      )}

      {fullUrl ? (
        <div className="flex flex-col gap-2 rounded-xl border bg-zinc-50 p-3 dark:bg-zinc-900 dark:border-zinc-800">
          <p className="break-all font-mono text-xs">{fullUrl}</p>
          <div className="flex flex-wrap gap-2">
            <button onClick={doCopy} className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Copiar</button>
            {whatsappUrl && (
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:bg-zinc-800 dark:border-zinc-700">Enviar por WhatsApp</a>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-zinc-500">Por seguridad, el enlace completo solo se muestra al generarlo o rotarlo.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {!access && (
          <button disabled={pending} onClick={() => run(() => createProjectOnboardingAccess({ projectId }), "active")} className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900">Generar enlace</button>
        )}
        {access?.status === "completed" && (
          <>
            {!needsConfirm("reopen") ? (
              <button disabled={pending} onClick={() => setConfirmAction("reopen")} className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700">Reabrir</button>
            ) : (
              <button disabled={pending} onClick={() => run(() => reopenProjectOnboarding({ projectId, expectedRevision: access.revision }), "active")} className="rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600">Confirmar reabrir</button>
            )}
          </>
        )}
        {access?.status === "active" && (
          <>
            {!needsConfirm("revoke") ? (
              <button disabled={pending} onClick={() => setConfirmAction("revoke")} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30">Revocar</button>
            ) : (
              <button disabled={pending} onClick={() => run(() => revokeProjectOnboarding({ projectId, expectedRevision: access.revision }), "revoked")} className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">Confirmar revocar</button>
            )}
          </>
        )}
        {access && (
          <>
            {!needsConfirm("rotate") ? (
              <button disabled={pending} onClick={() => setConfirmAction("rotate")} className="rounded-lg border bg-white px-3 py-2 text-sm hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700">Rotar enlace</button>
            ) : (
              <button disabled={pending} onClick={() => run(() => rotateProjectOnboarding({ projectId, expectedRevision: access.revision }), "active")} className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Confirmar rotar</button>
            )}
          </>
        )}
        {confirmAction && <button onClick={() => setConfirmAction(null)} className="rounded-lg px-3 py-2 text-xs underline">Cancelar</button>}
      </div>

      <p role="status" className="text-xs text-zinc-500">{message}</p>
    </div>
  );
}
