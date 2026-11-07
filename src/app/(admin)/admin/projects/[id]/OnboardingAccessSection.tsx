"use client";

import { useRouter } from "next/navigation";
import type { ActivationEvidence } from "@/lib/payments/activationProgress";
import { useState, useTransition } from "react";
import {
  createProjectOnboardingAccess,
  reopenProjectOnboarding,
  revokeProjectOnboarding,
  rotateProjectOnboarding,
  type ProjectOnboardingAccessRow,
} from "@/lib/actions/project-onboarding-admin";
import { formatRelative } from "@/lib/human-time";
import { COMMERCIAL_ADDONS } from "@/lib/commercial/addons";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";

function statusTone(access: ProjectOnboardingAccessRow | null): string {
  if (!access) return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  if (access.status === "completed") return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300";
  if (access.status === "revoked") return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300";
  return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300";
}

function statusDescription(access: ProjectOnboardingAccessRow | null): string {
  if (!access) return "Confirma el pago o anticipo acordado para habilitar el formulario privado.";
  if (access.status === "completed") return "El cliente ya envió su información. Puedes reabrir el formulario si necesita hacer cambios.";
  if (access.status === "revoked") return "Este enlace ya no funciona. Rota el enlace para enviar una invitación nueva.";
  return access.last_used_at
    ? "El cliente ya abrió el formulario. Usa el enlace que guardaste al emitirlo o genera uno nuevo para recordárselo."
    : "El cliente todavía no ha abierto el formulario.";
}

export function OnboardingAccessSection({ projectId, initial, commercialSelection, evidence, loadError }: { evidence: ActivationEvidence | null; loadError: string | null; projectId: string; initial: ProjectOnboardingAccessRow | null; commercialSelection?: { production: boolean; catalogDesignId: string | null; orderUpdatedAt?: string; total?: number | null; deposit?: number | null; confirmedAddons?: string[] | null } }) {
  const router = useRouter();
  const [localAccess, setAccess] = useState<ProjectOnboardingAccessRow | null>(initial);
  const access = initial && (!localAccess || initial.revision >= localAccess.revision) ? initial : localAccess;
  const commercialReady = !loadError && evidence?.ready === true;
  const commercialBlocked = !loadError && evidence?.ready === false;
  const structuralReady = !!evidence && !evidence.cancelled && evidence.accepted && evidence.total !== null && evidence.confirmedAddons !== null;
  const [path, setPath] = useState<{ value: string; revision: number } | null>(null);
  const [message, setMessage] = useState("");
  const [messageRequiresLink, setMessageRequiresLink] = useState(false);
  const [pending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<string | null>(null);
  const [exceptionReason, setExceptionReason] = useState("");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const fullUrl = commercialReady && path && path.revision === access?.revision ? `${origin}${path.value}` : null;
  const whatsappUrl = fullUrl ? `https://wa.me/?text=${encodeURIComponent(`Hola, completa tu información aquí: ${fullUrl}`)}` : null;

  const run = (
    action: () => Promise<{ success: true; data: { revision: number; path?: string } } | { success: false; error: string }>,
    nextStatus: string
  ) =>
    startTransition(async () => {
      setMessage("");
      setMessageRequiresLink(false);
      const result = await action();
      if (!result.success) { setMessage(result.error); router.refresh(); return; }
      setAccess((prev) => {
        if (!prev) return { status: nextStatus, revision: result.data.revision, last_used_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), completed_at: nextStatus === "completed" ? new Date().toISOString() : null, revoked_at: nextStatus === "revoked" ? new Date().toISOString() : null, rotated_at: null };
        return { ...prev, status: nextStatus, revision: result.data.revision, updated_at: new Date().toISOString(), ...(nextStatus === "completed" ? { completed_at: new Date().toISOString() } : {}), ...(nextStatus === "revoked" ? { revoked_at: new Date().toISOString() } : { revoked_at: null }), ...(nextStatus === "active" && result.data.path ? { rotated_at: new Date().toISOString(), completed_at: null, revoked_at: null } : {}) };
      });
      if (nextStatus === "revoked") setPath(null);
      else if (result.data.path) setPath({ value: result.data.path, revision: result.data.revision });
      router.refresh();
      setMessageRequiresLink(!!result.data.path);
      setMessage(result.data.path ? "Enlace listo." : nextStatus === "active" ? "Acceso actualizado. El enlace completo solo está disponible si se acaba de emitir o rotar." : nextStatus === "revoked" ? "Enlace revocado." : "Actualizado.");
      setConfirmAction(null);
    });

  const doCopy = async () => {
    if (!fullUrl) return;
    setMessageRequiresLink(true);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setMessage("Copiado al portapapeles.");
    } catch {
      setMessage("Copia este enlace manualmente:");
    }
  };

  const needsConfirm = (name: string) => confirmAction === name;

  return (
    <div className="mt-4 space-y-4">
      {!loadError && !evidence && <p role="alert" className="text-sm text-red-600">No pudimos verificar la condición comercial. Actualiza los datos antes de compartir el enlace, reabrir o generar uno nuevo.</p>}
      {commercialBlocked && <p role="alert" className="text-sm text-amber-700">Bloqueado por condición comercial: revisa pagos y alcance o registra una excepción de pago auditada. Compartir el enlace, reabrir y generar uno nuevo estarán disponibles cuando el servidor confirme la condición vigente. Puedes revocar un acceso activo.</p>}
      {loadError && <p role="alert" className="text-sm text-red-600">No pudimos consultar el acceso: {loadError}. Recarga antes de operar.</p>}
      <div className="rounded-xl border bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Estado del formulario</p>
            <p className="mt-1 text-sm font-semibold">{loadError || !evidence ? "Estado por confirmar" : commercialBlocked ? "Bloqueado por condición comercial" : access?.status === "completed" ? "Información recibida" : access?.status === "revoked" ? "Enlace revocado" : access?.status === "active" ? "Esperando al cliente" : "Sin enlace generado"}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${statusTone(access)}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${!access ? "bg-zinc-400" : access.status === "active" ? "bg-amber-500" : access.status === "completed" ? "bg-emerald-500" : "bg-red-500"}`} />
            {loadError || !evidence ? "Por confirmar" : commercialBlocked ? "Bloqueado" : access?.status === "active" ? "Activo" : access?.status === "completed" ? "Completado" : access?.status === "revoked" ? "Revocado" : "Pendiente"}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">{loadError || !evidence ? "No se ha podido verificar el estado actual del formulario." : commercialBlocked ? "El estado guardado del acceso se conserva; su uso está temporalmente bloqueado por los controles comerciales." : statusDescription(access)}</p>
        {access?.status === "active" && (
          <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
            Última visita: {access.last_used_at ? formatRelative(access.last_used_at) : "aún no visto"}
          </p>
        )}
      </div>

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
            <button type="button" onClick={doCopy} className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Copiar enlace</button>
            {whatsappUrl && (
              <a href={whatsappUrl} target="_blank" rel="noreferrer" className="rounded-lg border bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:bg-zinc-800 dark:border-zinc-700">Enviar por WhatsApp</a>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-zinc-500">El enlace privado completo solo aparece al emitirlo o rotarlo. Después de recargar no puede recuperarse desde su hash. Guarda el enlace al emitirlo o genera uno nuevo; esto invalida el anterior.</p>
      )}

      {commercialSelection && <div className="space-y-2 text-sm">
        <p>Diseño elegido: {getPortfolioFamily(commercialSelection.catalogDesignId ?? "")?.name ?? commercialSelection.catalogDesignId ?? "Por confirmar"}</p>
        <p>Alcance: {commercialSelection.confirmedAddons == null ? "Por confirmar" : ["Invitación base", ...COMMERCIAL_ADDONS.filter((addon) => commercialSelection.confirmedAddons?.includes(addon.id)).map((addon) => addon.label)].join(" · ")}</p>
        <p>Pago requerido para activar: {commercialSelection.total == null ? "Precio por definir" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(commercialSelection.deposit ?? commercialSelection.total)}</p>
      </div>}
      <label className="flex flex-col gap-2 text-sm">Excepción de pago (opcional, motivo auditado)<textarea minLength={10} maxLength={500} value={exceptionReason} onChange={(event) => setExceptionReason(event.target.value)} /><span>La activación requiere alcance, precio y pago suficiente. La excepción debe explicar por qué se habilita sin cubrir el umbral.</span></label>
      {confirmAction === "rotate" && commercialReady && <p role="alert" className="text-sm text-amber-700">Generar un enlace nuevo invalida el anterior. Tendrás que entregar el nuevo enlace al cliente.</p>}
      <div className="flex flex-wrap gap-2">
        {!access && (
              <button type="button" disabled={pending || !!loadError || !structuralReady || (!evidence?.ready && exceptionReason.trim().length < 10)} onClick={() => run(() => createProjectOnboardingAccess({ projectId, expectedUpdatedAt: evidence?.orderUpdatedAt, ...(exceptionReason.trim() ? { exceptionReason: exceptionReason.trim() } : {}) }), "active")} className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-zinc-900">Habilitar formulario</button>
        )}
        {access && <button type="button" disabled={pending || !!loadError || !structuralReady || exceptionReason.trim().length < 10} onClick={() => run(() => createProjectOnboardingAccess({ projectId, expectedUpdatedAt: evidence?.orderUpdatedAt, exceptionReason: exceptionReason.trim() }), access.status)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Registrar excepción de pago</button>}
        {access?.status === "completed" && (
          <>
            {!needsConfirm("reopen") ? (
              <button type="button" disabled={pending || !commercialReady} onClick={() => setConfirmAction("reopen")} className="disabled:opacity-50 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700">Reabrir formulario</button>
            ) : (
              <button disabled={pending || !commercialReady} onClick={() => run(() => reopenProjectOnboarding({ projectId, expectedRevision: access.revision }), "active")} className="disabled:opacity-50 rounded-lg bg-amber-500 px-3 py-2 text-sm font-medium text-white hover:bg-amber-600">Confirmar reabrir</button>
            )}
          </>
        )}
        {access?.status === "active" && (
          <>
            {!needsConfirm("revoke") ? (
              <button type="button" disabled={pending || !!loadError} onClick={() => setConfirmAction("revoke")} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/30">Revocar enlace</button>
            ) : (
              <button disabled={pending || !!loadError} onClick={() => run(() => revokeProjectOnboarding({ projectId, expectedRevision: access.revision }), "revoked")} className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700">Confirmar revocar</button>
            )}
          </>
        )}
        {access && (
          <>
            {!needsConfirm("rotate") ? (
              <button type="button" disabled={pending || !commercialReady} onClick={() => setConfirmAction("rotate")} className="disabled:opacity-50 rounded-lg border bg-white px-3 py-2 text-sm hover:bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700">Generar enlace nuevo</button>
            ) : (
              <button disabled={pending || !commercialReady} onClick={() => run(() => rotateProjectOnboarding({ projectId, expectedRevision: access.revision }), "active")} className="disabled:opacity-50 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900">Confirmar rotar</button>
            )}
          </>
        )}
        {confirmAction && <button type="button" onClick={() => setConfirmAction(null)} className="rounded-lg px-3 py-2 text-xs underline">Cancelar</button>}
      </div>

      <p role="status" className="text-xs text-zinc-500">{!messageRequiresLink || fullUrl ? message : ""}</p>
    </div>
  );
}
