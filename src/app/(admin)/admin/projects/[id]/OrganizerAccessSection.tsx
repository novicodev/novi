"use client";

import { useState, useTransition } from "react";
import { createOrganizerAccount, regenerateOrganizerPassword, setOrganizerAccountStatus, type OrganizerAccountRow } from "@/lib/actions/organizer-accounts";
import { CopyButton } from "@/components/ui/copy-button";

export function OrganizerAccessSection({ projectId, slug, initial }: { projectId: string; slug: string; initial: OrganizerAccountRow | null }) {
  const [account, setAccount] = useState(initial);
  const [credential, setCredential] = useState<{ slug: string; password: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<void>) => startTransition(async () => { setNotice(null); setCredential(null); await fn(); });
  return <section className="rounded-xl bg-card p-5 ring-1 ring-foreground/10">
    <h2 className="text-sm font-semibold">Acceso del organizador</h2>
    <p className="mt-1 text-xs text-zinc-500">Permite gestionar los invitados de este proyecto desde <code>/organizer</code>.</p>
    {!account ? <button disabled={pending} onClick={() => run(async () => { const r = await createOrganizerAccount(slug, projectId); if (!r.success) return setNotice(r.error); setAccount(r.data.account); setCredential({ slug: r.data.account.slug, password: r.data.password }); })} className="mt-4 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">Crear acceso</button> : <div className="mt-4 flex flex-wrap items-center gap-3 text-xs"><span className="font-mono">Usuario: {account.slug}</span><span className={account.status === "active" ? "text-emerald-600" : "text-red-600"}>{account.status === "active" ? "Activo" : "Revocado"}</span><button disabled={pending} onClick={() => run(async () => { const r = await regenerateOrganizerPassword(account.id); if (!r.success) return setNotice(r.error); setCredential({ slug: account.slug, password: r.data.password }); })} className="rounded-md border px-3 py-1.5 disabled:opacity-50">Regenerar contraseña</button><button disabled={pending} onClick={() => run(async () => { const next = account.status === "active" ? "revoked" : "active"; const r = await setOrganizerAccountStatus(account.id, next); if (!r.success) return setNotice(r.error); setAccount({ ...account, status: next }); })} className="rounded-md border px-3 py-1.5 disabled:opacity-50">{account.status === "active" ? "Revocar" : "Reactivar"}</button></div>}
    {credential && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950"><p className="font-medium">Entrega estas credenciales ahora; la contraseña no volverá a mostrarse.</p><div className="mt-3 space-y-2"><div className="flex flex-wrap items-center gap-2"><span>Usuario: <code className="font-semibold">{credential.slug}</code></span><CopyButton value={credential.slug} label="Copiar usuario" /></div><div className="flex flex-wrap items-center gap-2"><span>Contraseña: <code className="font-semibold">{credential.password}</code></span><CopyButton value={credential.password} label="Copiar contraseña" /></div><CopyButton value={`Usuario: ${credential.slug}\nContraseña: ${credential.password}`} label="Copiar credenciales" className="rounded-md bg-emerald-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800" /></div></div>}
    {notice && <p className="mt-3 text-sm text-red-600">{notice}</p>}
  </section>;
}
