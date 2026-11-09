"use client";

import type { ActivationEvidence } from "@/lib/payments/activationProgress";
import { useState, useTransition } from "react";
import { createOrganizerAccount, regenerateOrganizerPassword, setOrganizerAccountStatus, type OrganizerAccountRow } from "@/lib/actions/organizer-accounts";
import { CopyButton } from "@/components/ui/copy-button";

export function OrganizerAccessSection({ projectId, slug, initial, evidence, effective, loadError, onActivation }: { evidence: ActivationEvidence | null; effective: boolean; loadError: string | null; onActivation: () => void; projectId: string; slug: string; initial: OrganizerAccountRow | null }) {
  const [account, setAccount] = useState(initial);
  const [credential, setCredential] = useState<{ slug: string; password: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<void>) => startTransition(async () => { setNotice(null); setCredential(null); await fn(); });
  return <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
    <h2 className="text-sm font-semibold">Acceso del organizador</h2>
    <p className="mt-1 text-xs text-zinc-500">Permite gestionar los invitados de este proyecto desde <code>/organizer</code>.</p>
    <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
      <div><dt>Solicitado</dt><dd>{evidence?.requestedAddons == null ? "Por confirmar" : evidence.requestedAddons.includes("novi-rsvp") ? "RSVP Novi y gestión de invitados" : "No solicitado"}</dd></div>
      <div><dt>Contratado</dt><dd>{evidence?.confirmedAddons == null ? "Por confirmar" : evidence.confirmedAddons.includes("novi-rsvp") ? "RSVP Novi y gestión de invitados" : "Fuera del alcance confirmado"}</dd></div>
      <div><dt>Condición comercial del pedido</dt><dd>{!evidence ? "Por confirmar" : evidence.ready ? "Cubierta según controles vigentes" : "Pendiente de regularizar"}</dd></div>
      <div><dt>Permiso efectivo</dt><dd>{loadError ? "Por confirmar" : effective ? "Gestión de invitados concedida" : "Pendiente de activación"}</dd></div>
      <div><dt>Operación autorizada</dt><dd>{!evidence ? "Por confirmar" : evidence.guestAllowed ? "Disponible" : "Bloqueada por los controles actuales"}</dd></div>
      <div><dt>Credenciales</dt><dd>{loadError ? "Por confirmar" : account ? account.status === "active" ? "Cuenta activa" : "Cuenta revocada" : "Sin emitir"}</dd></div>
    </dl>
    <p className="mt-3 text-xs text-zinc-500">Puedes crear invitados sin desplegar la invitación. El despliegue habilita el destino público de sus enlaces. Los permisos no acreditan soporte del diseño.</p>
    {loadError && <p role="alert" className="mt-3 text-sm text-red-600">No pudimos verificar el acceso: {loadError}. Recarga antes de operar.</p>}
    {!loadError && !evidence?.guestAllowed && <div className="mt-3 text-sm"><p>Revisa pagos, habilitación y permisos antes de entregar credenciales.</p><button type="button" onClick={onActivation} className="underline">Revisar formulario y activación</button></div>}
    {!account ? <button disabled={pending || !!loadError || !evidence?.guestAllowed} onClick={() => run(async () => { const r = await createOrganizerAccount(slug, projectId); if (!r.success) return setNotice(r.error); setAccount(r.data.account); setCredential({ slug: r.data.account.slug, password: r.data.password }); })} className="mt-4 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">Crear acceso</button> : <div className="mt-4 flex flex-wrap items-center gap-3 text-xs"><span className="font-mono">Usuario: {account.slug}</span><span className={account.status === "active" ? "text-emerald-600" : "text-red-600"}>{account.status === "active" ? "Activo" : "Revocado"}</span><button disabled={pending || !!loadError} onClick={() => run(async () => { const r = await regenerateOrganizerPassword(account.id); if (!r.success) return setNotice(r.error); setCredential({ slug: account.slug, password: r.data.password }); })} className="rounded-md border px-3 py-1.5 disabled:opacity-50">Regenerar contraseña</button><button disabled={pending || !!loadError} onClick={() => run(async () => { const next = account.status === "active" ? "revoked" : "active"; const r = await setOrganizerAccountStatus(account.id, next); if (!r.success) return setNotice(r.error); setAccount({ ...account, status: next }); })} className="rounded-md border px-3 py-1.5 disabled:opacity-50">{account.status === "active" ? "Revocar" : "Reactivar"}</button></div>}
    {credential && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"><p className="font-medium">Entrega estas credenciales ahora; la contraseña no volverá a mostrarse.</p><div className="mt-3 space-y-2"><div className="flex flex-wrap items-center gap-2"><span>Usuario: <code className="font-semibold">{credential.slug}</code></span><CopyButton value={credential.slug} label="Copiar usuario" /></div><div className="flex flex-wrap items-center gap-2"><span>Contraseña: <code className="font-semibold">{credential.password}</code></span><CopyButton value={credential.password} label="Copiar contraseña" /></div><CopyButton value={`Usuario: ${credential.slug}\nContraseña: ${credential.password}`} label="Copiar credenciales" className="rounded-md bg-emerald-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800" /></div></div>}
    {notice && <p className="mt-3 text-sm text-red-600">{notice}</p>}
  </section>;
}
