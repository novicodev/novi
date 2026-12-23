"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishInvitationDraft } from "@/invitations/production/actions";

/** Publishes exactly the revision rendered next to it (ADR 0035). `embedded` drops the page-top sticky for the Diseño tab (#377). */
export function PublishBar({ projectId, revision, release, stale, published, balanceNotice = null, embedded = false }: {
  projectId: string;
  revision: number;
  release: string;
  stale: boolean;
  published: boolean;
  /** From `publishBalanceNotice`; the Diseño tab shows it above the panel instead. */
  balanceNotice?: string | null;
  embedded?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string; path?: string } | null>(null);

  return (
    <div data-testid="publish-bar" className={`flex flex-wrap items-center gap-x-4 gap-y-2 bg-white px-4 py-2 text-sm text-zinc-900 ${embedded ? "rounded-t-lg border" : "sticky top-0 z-50 border-b shadow-sm"}`}>
      <span className="font-medium">Vista previa · revisión {revision}</span>
      <span className="text-xs text-zinc-500">{release}</span>
      {stale ? (
        <span role="alert" className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
          Borrador desactualizado: cambiaron hechos, ajustes o fotos. Guarda un borrador nuevo.
        </span>
      ) : null}
      {balanceNotice ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">{balanceNotice}</span> : null}
      {published && !message?.ok ? <span className="text-xs text-emerald-700">Ya hay una versión publicada.</span> : null}
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          setMessage(null);
          const result = await publishInvitationDraft(projectId, revision);
          setMessage(result.success
            ? { ok: true, text: "Versión publicada.", path: result.data.publicPath }
            : { ok: false, text: result.error });
          router.refresh();
        })}
        className="ml-auto rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
      >
        {pending ? "Publicando…" : "Publicar esta versión"}
      </button>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className="basis-full text-xs">
          {message.text}{" "}
          {message.path ? <a href={message.path} target="_blank" rel="noreferrer" className="font-medium underline">Abrir {message.path}</a> : null}
        </p>
      ) : null}
    </div>
  );
}
