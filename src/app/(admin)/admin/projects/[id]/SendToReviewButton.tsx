"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendProjectToReview } from "@/lib/actions/project-brief";

/**
 * "Enviar a revisión" (#374), next to the preview link. Sends the status this
 * screen showed so a stale session gets the existing conflict error.
 */
export function SendToReviewButton({ projectId, projectStatus }: { projectId: string; projectStatus: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (projectStatus !== "ready" && projectStatus !== "in_progress") return null;

  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => startTransition(async () => {
          setError(null);
          const result = await sendProjectToReview(projectId, projectStatus);
          if (!result.success) setError(result.code === "CONFLICT" ? "Otra sesión cambió el estado del pedido. Recarga la página." : result.error);
          router.refresh();
        })}
        className="rounded-md border border-zinc-900 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-zinc-100"
      >
        {pending ? "Enviando…" : "Enviar a revisión"}
      </button>
      {error ? <span role="alert" className="text-xs text-red-600">{error}</span> : null}
    </>
  );
}
