"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { saveInvitationDraft } from "@/invitations/production/actions";
import { ProductionSettings } from "./ProductionSettings";
import { SendToReviewButton } from "./SendToReviewButton";

type Assets = React.ComponentProps<typeof ProductionSettings>["assets"];

/** Simplified production (#367): template settings, then save draft, then preview. */
export function DesignPanel({ projectId, projectStatus, assets, capabilities, hasRuntimeDraft }: {
  projectId: string;
  /** `projects.status`, for "Enviar a revisión" (#374). */
  projectStatus: string;
  assets: Assets;
  capabilities: string[];
  hasRuntimeDraft: boolean;
}) {
  const router = useRouter();
  const [blocked, setBlocked] = useState(true);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saved, setSaved] = useState(hasRuntimeDraft);

  return (
    <section aria-labelledby={`design-${projectId}`} className="mt-3 space-y-2">
      <h3 id={`design-${projectId}`} className="text-sm font-semibold">Diseño</h3>
      <ProductionSettings projectId={projectId} assets={assets} capabilities={capabilities} onAvailabilityChange={setBlocked} showPresets />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending || blocked}
          onClick={() => startTransition(async () => {
            setMessage(null);
            const result = await saveInvitationDraft(projectId);
            if (result.success) {
              setSaved(true);
              setMessage({ ok: true, text: `Borrador guardado (revisión ${result.data.revision}). Previsualízalo y publica esa versión.` });
            } else {
              setMessage({ ok: false, text: result.error });
            }
            router.refresh();
          })}
        >
          {pending ? "Guardando…" : "Guardar borrador"}
        </Button>
        {saved ? (
          <a href={`/admin/projects/${projectId}/runtime-preview`} target="_blank" rel="noreferrer" className="rounded-md border px-3 py-1.5 text-xs font-medium">
            Previsualizar borrador
          </a>
        ) : null}
        {saved ? <SendToReviewButton projectId={projectId} projectStatus={projectStatus} /> : null}
      </div>
      {blocked ? <p className="text-xs text-muted-foreground">Guarda los ajustes de la plantilla antes de guardar el borrador.</p> : null}
      {message ? <p role={message.ok ? "status" : "alert"} className="text-xs">{message.text}</p> : null}
    </section>
  );
}
