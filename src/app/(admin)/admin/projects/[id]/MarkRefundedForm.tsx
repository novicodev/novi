"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markGatewayPaymentRefunded } from "@/lib/actions/payment-links";
import type { ProjectPayment } from "@/lib/payments/types";

/** Records a refund that was already made from Wompi's panel. */
export function MarkRefundedForm({ projectId, payment }: { projectId: string; payment: ProjectPayment }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-3 text-xs underline">Marcar devuelto</button>;
  return <form className="mt-4 space-y-3 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-900/60" onSubmit={(event) => {
    event.preventDefault(); setError(null);
    startTransition(async () => {
      const result = await markGatewayPaymentRefunded({ projectId, paymentId: payment.id, expectedRevision: payment.revision, reason });
      if (!result.success) { setError(result.error); return; }
      setOpen(false); router.refresh();
    });
  }}>
    <p className="font-medium">Marcar este pago como devuelto</p>
    <p className="text-zinc-600 dark:text-zinc-400">Primero devuelve la plata desde Wompi: esto solo lo anota en Novi. El pago deja de contar y, si ya no cubre lo acordado, el formulario del cliente se cierra.</p>
    <label className="block">Motivo<textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={500} required rows={2} className="mt-1 w-full rounded border bg-transparent p-2" /></label>
    {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
    <div className="flex gap-3"><button type="submit" disabled={pending} className="rounded-lg bg-zinc-900 px-3 py-1.5 font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">Marcar devuelto</button>
      <button type="button" onClick={() => setOpen(false)} className="underline">Cancelar</button></div>
  </form>;
}
