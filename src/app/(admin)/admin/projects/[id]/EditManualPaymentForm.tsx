"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fitUpload } from "@/lib/storage/fit-upload";
import { updateManualPayment } from "@/lib/actions/manual-payments";
import { formatCopInput, parseCopInput } from "./RegisterManualPaymentForm";
import type { ProjectPayment } from "@/lib/payments/types";

const types = [["deposit", "Anticipo"], ["balance", "Saldo"], ["full", "Pago completo"], ["addon", "Addon"], ["other", "Otro"]] as const;
const methods = [["nequi", "Nequi"], ["daviplata", "Daviplata"], ["bancolombia", "Bancolombia"], ["cash", "Efectivo"], ["other", "Otro"]] as const;
const statuses = [["confirmed", "Confirmado"], ["rejected", "Rechazado"], ["refunded", "Reembolsado"], ["pending", "Pendiente"]] as const;

export function EditManualPaymentForm({ projectId, payment }: { projectId: string; payment: ProjectPayment }) {
  const router = useRouter(); const [open, setOpen] = useState(false); const [pending, startTransition] = useTransition();
  const [amount, setAmount] = useState(String(payment.amount)); const [status, setStatus] = useState<ProjectPayment["status"]>(payment.status); const [error, setError] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null); const form = new FormData(event.currentTarget); const parsedAmount = parseCopInput(amount);
    if (!parsedAmount) { setError("Ingresa un monto COP entero mayor que cero."); return; }
    form.set("amount", String(parsedAmount)); form.set("status", status); form.set("projectId", projectId); form.set("paymentId", payment.id); form.set("expectedRevision", String(payment.revision)); const paidAt = String(form.get("paidAt") ?? ""); form.set("paidAt", paidAt ? `${paidAt}T12:00:00-05:00` : "");
    startTransition(async () => { const sizeError = await fitUpload(form, "receipt"); if (sizeError) { setError(sizeError); return; } const result = await updateManualPayment(form); if (!result.success) { setError(result.code === "CONFLICT" ? "Este pago cambió. Recarga la página e inténtalo de nuevo." : result.error); return; } setNotice(result.data.cleanupWarning ?? "Corrección guardada y auditada."); setOpen(false); router.refresh(); });
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="ml-3 text-xs underline">Corregir pago</button>;
  return <form onSubmit={submit} className="mt-4 space-y-3 rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-900/60">
    <p className="font-medium">Corregir pago manual</p>
    <div className="grid gap-3 sm:grid-cols-2"><label>Monto<input value={formatCopInput(amount)} inputMode="numeric" onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} className="mt-1 h-8 w-full rounded border bg-transparent px-2" required /></label><label>Concepto<select name="paymentType" defaultValue={payment.paymentType} className="mt-1 h-8 w-full rounded border bg-transparent px-2">{types.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label>Método<select name="method" defaultValue={payment.method} className="mt-1 h-8 w-full rounded border bg-transparent px-2">{methods.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label>Estado<select value={status} onChange={(e) => setStatus(e.target.value as ProjectPayment["status"])} className="mt-1 h-8 w-full rounded border bg-transparent px-2">{statuses.map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label>Fecha<input name="paidAt" type="date" defaultValue={payment.paidAt?.slice(0,10) ?? ""} className="mt-1 h-8 w-full rounded border bg-transparent px-2" /></label><label>Referencia<input name="reference" defaultValue={payment.reference ?? ""} maxLength={160} className="mt-1 h-8 w-full rounded border bg-transparent px-2" /></label></div>
    <label className="block">Notas<textarea name="notes" defaultValue={payment.notes ?? ""} maxLength={2000} className="mt-1 w-full rounded border bg-transparent p-2" rows={2} /></label>
    <label className="block">Nuevo comprobante (opcional)<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1 block w-full" /></label>
    <label className="block">Motivo de corrección *<textarea name="correctionReason" minLength={10} maxLength={500} required className="mt-1 w-full rounded border bg-transparent p-2" rows={2} /></label>
    <p className="text-zinc-500">“Reembolsado” solo registra una devolución total ya hecha fuera de Novi.</p>{error && <p role="alert" className="text-red-700">{error}</p>}{notice && <p role="status" className="text-emerald-700">{notice}</p>}<div className="flex gap-3"><button disabled={pending} className="rounded bg-zinc-900 px-3 py-1.5 text-white dark:bg-white dark:text-zinc-900">{pending ? "Guardando…" : "Guardar corrección"}</button><button type="button" className="underline" onClick={() => setOpen(false)}>Cancelar</button></div>
  </form>;
}
