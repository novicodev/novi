"use client";

import type { CreateProjectDraftResult } from "@/lib/actions/events";

/**
 * Success view (task 2.7 — parity with the ProjectForm current view): shows
 * the generated slug and the secure draft link with the same testids
 * (`draft-success` / `draft-slug` / `draft-link`).
 */

type SuccessViewProps = {
  result: Extract<CreateProjectDraftResult, { success: true }>;
};

export function SuccessView({ result }: SuccessViewProps) {
  return (
    <div role="status" data-testid="draft-success" className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 className="text-2xl font-medium">¡Proyecto creado!</h2>
      <p>Tu invitación quedó guardada como borrador. El equipo de Novi la revisará y te contactará.</p>
      <p className="text-sm text-muted-foreground">
        URL pública (borrador): <span data-testid="draft-slug">/{result.data.slug}</span>
      </p>
      <a data-testid="draft-link" className="font-semibold underline" href={result.data.secureDraftLink}>
        Ver {result.data.secureDraftLink}
      </a>
    </div>
  );
}