"use client";

import type { CreateProjectDraftResult } from "@/lib/actions/events";

/**
 * Public submission confirmation. Project metadata remains available to the
 * internal workflow but is intentionally not exposed to the client.
 */

type SuccessViewProps = {
  result: Extract<CreateProjectDraftResult, { success: true }>;
};

export function SuccessView(props: SuccessViewProps) {
  // The shell keeps passing the internal action result; it is deliberately not
  // rendered on this public confirmation screen.
  void props;
  return (
    <div role="status" data-testid="submission-success" className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 className="text-2xl font-medium">¡Recibimos tu solicitud!</h2>
      <p>Revisaremos la información de tu invitación y te contactaremos pronto para confirmar los siguientes pasos.</p>
      <p className="text-sm text-muted-foreground">Tu solicitud incluye hasta dos rondas de ajustes sobre la propuesta.</p>
    </div>
  );
}
