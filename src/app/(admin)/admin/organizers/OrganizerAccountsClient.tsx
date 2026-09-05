"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createOrganizerAccount,
  regenerateOrganizerPassword,
  setOrganizerAccountStatus,
  type OrganizerAccountRow,
} from "@/lib/actions/organizer-accounts";
import { CopyButton } from "@/components/ui/copy-button";

export function OrganizerAccountsClient({ accounts }: { accounts: OrganizerAccountRow[] }) {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [credential, setCredential] = useState<{ slug: string; password: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function createAccount() {
    setNotice(null);
    setCredential(null);
    startTransition(async () => {
      const result = await createOrganizerAccount(slug);
      if (!result.success) {
        setNotice(result.error);
        return;
      }
      setCredential({ slug: result.data.account.slug, password: result.data.password });
      setSlug("");
      router.refresh();
    });
  }

  function regenerate(account: OrganizerAccountRow) {
    setNotice(null);
    setCredential(null);
    startTransition(async () => {
      const result = await regenerateOrganizerPassword(account.id);
      if (!result.success) {
        setNotice(result.error);
        return;
      }
      setCredential({ slug: account.slug, password: result.data.password });
    });
  }

  function toggleStatus(account: OrganizerAccountRow) {
    setNotice(null);
    startTransition(async () => {
      const next = account.status === "active" ? "revoked" : "active";
      const result = await setOrganizerAccountStatus(account.id, next);
      if (!result.success) {
        setNotice(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-white p-5 dark:bg-zinc-950 dark:border-zinc-800">
        <h1 className="text-xl font-semibold">Accesos de invitados</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Crea una cuenta para una lista lógica identificada por slug. La contraseña solo se muestra ahora.
        </p>
        <div className="mt-4 flex max-w-lg gap-2">
          <input
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="ej. danna-xv"
            aria-label="Slug de la invitación"
            disabled={isPending}
            className="min-w-0 flex-1 rounded-md border px-3 py-2 text-sm dark:bg-zinc-900 dark:border-zinc-700"
          />
          <button
            type="button"
            onClick={createAccount}
            disabled={isPending || !slug.trim()}
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900"
          >
            Crear acceso
          </button>
        </div>
        {notice ? <p role="status" className="mt-3 text-sm text-red-600">{notice}</p> : null}
        {credential ? (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
            <p className="font-medium">Entrega estas credenciales ahora; la contraseña no volverá a mostrarse.</p>
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span>Usuario: <code className="font-semibold">{credential.slug}</code></span>
                <CopyButton value={credential.slug} label="Copiar usuario" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span>Contraseña: <code className="font-semibold">{credential.password}</code></span>
                <CopyButton value={credential.password} label="Copiar contraseña" />
              </div>
              <CopyButton
                value={`Usuario: ${credential.slug}\nContraseña: ${credential.password}`}
                label="Copiar credenciales"
                className="rounded-md bg-emerald-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 dark:bg-emerald-200 dark:text-emerald-950"
              />
            </div>
          </div>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-xl border bg-white dark:bg-zinc-950 dark:border-zinc-800">
        <div className="border-b px-5 py-4 dark:border-zinc-800"><h2 className="font-semibold">Cuentas existentes</h2></div>
        {accounts.length === 0 ? (
          <p className="p-5 text-sm text-zinc-500">Aún no hay accesos organizadores.</p>
        ) : (
          <ul className="divide-y dark:divide-zinc-800">
            {accounts.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div>
                  <p className="font-mono text-sm font-medium">{account.slug}</p>
                  <p className="mt-1 text-xs text-zinc-500">{account.status === "active" ? "Activa" : "Revocada"}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => regenerate(account)} disabled={isPending} className="rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-50">
                    Regenerar clave
                  </button>
                  <button type="button" onClick={() => toggleStatus(account)} disabled={isPending} className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 disabled:opacity-50 dark:border-red-900 dark:text-red-300">
                    {account.status === "active" ? "Revocar" : "Reactivar"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
