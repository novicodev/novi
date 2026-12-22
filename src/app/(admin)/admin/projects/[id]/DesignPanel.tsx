"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { saveInvitationDraft } from "@/invitations/production/actions";
import { PublishBar } from "./runtime-preview/PublishBar";
import { ProductionSettings } from "./ProductionSettings";
import { SendToReviewButton } from "./SendToReviewButton";

type Assets = React.ComponentProps<typeof ProductionSettings>["assets"];

/** The saved draft the server read for this render; `revision` is what Publicar sends. */
export type DesignDraft = { revision: number; release: string; stale: boolean; published: boolean };

/** Simplified production (#367, #377): template settings, save draft, preview and publish that revision. */
export function DesignPanel({ projectId, projectStatus, assets, capabilities, draft }: {
  projectId: string;
  /** `projects.status`, for "Enviar a revisión" (#374). */
  projectStatus: string;
  assets: Assets;
  capabilities: string[];
  /** Null until a renderable draft exists. */
  draft: DesignDraft | null;
}) {
  const router = useRouter();
  const [blocked, setBlocked] = useState(true);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // Remounts the bar after each save so an old publish result never sits next to a new draft.
  const [saves, setSaves] = useState(0);
  const previewPath = `/admin/projects/${projectId}/runtime-preview`;

  return (
    <section aria-labelledby={`design-${projectId}`} className="mt-3 space-y-2">
      <h3 id={`design-${projectId}`} className="text-sm font-semibold">Diseño</h3>
      <ProductionSettings projectId={projectId} assets={assets} capabilities={capabilities} onAvailabilityChange={setBlocked} simpleProduction />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending || blocked}
          onClick={() => startTransition(async () => {
            setMessage(null);
            const result = await saveInvitationDraft(projectId);
            if (result.success) {
              setSaves((count) => count + 1);
              setMessage({ ok: true, text: `Borrador guardado (revisión ${result.data.revision}). Revísalo en la vista previa y publica esa versión.` });
            } else {
              setMessage({ ok: false, text: result.error });
            }
            router.refresh();
          })}
        >
          {pending ? "Guardando…" : "Guardar borrador"}
        </Button>
        {draft ? (
          <a href={previewPath} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">
            Abrir vista completa
          </a>
        ) : null}
        {draft ? <SendToReviewButton projectId={projectId} projectStatus={projectStatus} /> : null}
      </div>
      {blocked ? <p className="text-xs text-muted-foreground">Guarda los ajustes de la plantilla antes de guardar el borrador.</p> : null}
      {message ? <p role={message.ok ? "status" : "alert"} className="text-xs">{message.text}</p> : null}
      {draft ? (
        <div className="pt-2">
          <PublishBar key={saves} projectId={projectId} {...draft} embedded />
          <div className="rounded-b-lg border border-t-0 bg-muted/40 sm:p-4">
            <iframe
              key={draft.revision}
              title={`Vista previa de la revisión ${draft.revision}`}
              src={`${previewPath}/embed?revision=${draft.revision}`}
              className="mx-auto block h-[75vh] w-full bg-white sm:max-w-[430px] sm:rounded-lg sm:border"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
