"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import type { RequestQuote } from "@/lib/commercial/quote";
import { addInternalNote, updateServiceRequestStatus } from "@/lib/actions/service-request-admin";
import { cn } from "@/lib/utils";
import { OrderConfirmed, type ConfirmedOrder } from "./OrderConfirmed";
import { OrderForm } from "./OrderForm";

const STATUS_LABELS: Record<string, string> = {
  new: "Nueva", contacted: "Contactada", qualified: "Calificada", converted: "Convertida",
  "in-production": "En producción", delivered: "Entregada", rejected: "Descartada",
};
/** Kept only to name legacy rows: no code writes these statuses (#378). */
const UNWRITTEN_STATUSES = new Set(["in-production", "delivered"]);
/** An order can be confirmed from any of these; confirming qualifies the request. */
const OPEN_STATUSES = new Set(["new", "contacted", "qualified"]);
const inputClass = "block min-h-11 w-full rounded-lg border bg-transparent p-2";

type Props = {
  id: string; status: string; projectId?: string | null; contactName?: string;
  contactChannel?: string | null; contactValue?: string | null;
  quote?: RequestQuote | null; requestedAddons?: string[]; catalogDesignId?: string | null;
  expectedUpdatedAt: string; intakeRevision?: number; children?: ReactNode;
};

export function RequestActions({ id, status, projectId, contactName = "", contactChannel, contactValue, requestedAddons = [], catalogDesignId, quote,
  expectedUpdatedAt, intakeRevision, children }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [confirmed, setConfirmed] = useState<ConfirmedOrder | null>(null);
  const client = contactName.trim().split(/\s+/)[0] || "el cliente";
  const reviewing = !projectId && !confirmed && OPEN_STATUSES.has(status);
  const run = (action: () => Promise<{ success: boolean }>, successMessage: string) => startTransition(async () => {
    try {
      const result = await action();
      setMessage(result.success ? successMessage : "No se pudo guardar. Intenta de nuevo.");
      if (result.success) router.refresh();
    } catch { setMessage("No se pudo guardar. Intenta de nuevo."); }
  });

  // Outside the order form: it has its own forms, and a note never confirms an order.
  const request = <details open={!reviewing} className="group rounded-xl border bg-card">
    <summary className="cursor-pointer px-5 py-4 font-medium">Notas y datos de la solicitud</summary>
    <section aria-label="Solicitud" className="space-y-5 px-5 pb-5">
      {children}
      <label className="flex flex-col gap-2 text-sm font-medium">Estado de la solicitud
        <select className={inputClass} value={status} disabled={pending} onChange={(event) => run(() => updateServiceRequestStatus(id, event.target.value), "Estado actualizado.")}>
          {Object.entries(STATUS_LABELS).filter(([value]) => !UNWRITTEN_STATUSES.has(value) || value === status).map(([value, label]) => <option key={value} disabled={value === "converted" && !projectId} value={value}>{label}</option>)}
        </select>
      </label>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault(); const note = new FormData(event.currentTarget).get("note");
        run(() => addInternalNote(id, note), "Nota guardada.");
      }}>
        <label className="block space-y-2 text-sm font-medium"><span>Nota interna</span><textarea name="note" required maxLength={2000} disabled={pending} rows={3} className={inputClass} /></label>
        <button disabled={pending} className="min-h-11 rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Guardar nota</button>
      </form>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    </section>
  </details>;

  if (reviewing) return <OrderForm requestId={id} client={client} quote={quote ?? null} requestedAddons={requestedAddons}
    catalogDesignId={catalogDesignId ?? null} qualified={status === "qualified"} expectedUpdatedAt={expectedUpdatedAt}
    intakeRevision={intakeRevision} onConfirmed={setConfirmed}>{request}</OrderForm>;

  return <div className="max-w-2xl space-y-5">
    {confirmed ? <OrderConfirmed order={confirmed} client={client} phone={contactChannel === "whatsapp" ? contactValue : null} />
      : <section aria-label="Pedido" className="space-y-3 rounded-xl border bg-card p-5">
        {projectId ? <>
          <p>Esta solicitud ya tiene un pedido.</p>
          <Link href={`/admin/projects/${projectId}`} className={cn(buttonVariants(), "min-h-11 px-4")}>Abrir pedido</Link>
        </> : <p>La solicitud está descartada. Cambia su estado si quieres confirmar un pedido.</p>}
      </section>}
    {request}
  </div>;
}
