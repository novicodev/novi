"use client";

import { useState, useTransition } from "react";
import { addInternalNote, associateServiceRequestEvent, updateServiceRequestStatus } from "@/lib/actions/service-request-admin";

export function RequestActions({ id, status, eventId }: { id: string; status: string; eventId?: string | null }) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<{ success: boolean }>, success: string) => startTransition(async () => setMessage((await action()).success ? success : "No se pudo guardar."));
  return (
    <div className="space-y-4 rounded-lg border bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      <label className="block text-sm font-medium">Estado
        <select aria-label="Estado de la solicitud" defaultValue={status} disabled={pending} onChange={(e) => run(() => updateServiceRequestStatus(id, e.target.value), "Estado actualizado.")} className="mt-1 block w-full rounded-md border p-2">
          {['new', 'contacted', 'qualified', 'in-production', 'delivered', 'rejected'].map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <form onSubmit={(e) => { e.preventDefault(); const note = new FormData(e.currentTarget).get("note"); run(() => addInternalNote(id, note), "Nota guardada."); e.currentTarget.reset(); }} className="space-y-2">
        <label className="block text-sm font-medium">Nota interna<textarea name="note" required rows={3} className="mt-1 block w-full rounded-md border p-2" /></label>
        <button disabled={pending} className="rounded-md bg-zinc-900 px-3 py-2 text-sm text-white">Guardar nota</button>
      </form>
      <form onSubmit={(e) => { e.preventDefault(); const eventId = new FormData(e.currentTarget).get("eventId"); run(() => associateServiceRequestEvent(id, eventId), "Evento asociado."); }} className="space-y-2">
        <label className="block text-sm font-medium">Event ID<input name="eventId" defaultValue={eventId ?? ""} required className="mt-1 block w-full rounded-md border p-2 font-mono text-sm" /></label>
        <button disabled={pending} className="rounded-md border px-3 py-2 text-sm">Asociar evento existente</button>
      </form>
      <p role="status" aria-live="polite" className="text-sm text-zinc-500">{message}</p>
    </div>
  );
}
