"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addInternalNote, updateServiceRequestStatus } from "@/lib/actions/service-request-admin";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";
import { availablePortfolioDemos, getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS, type CommercialAddonId } from "@/lib/commercial/addons";

type Props = {
  id: string; status: string; projectId?: string | null; contactName?: string;
  contactChannel?: string | null; contactValue?: string | null; eventType?: string | null; eventDate?: string | null;
  requestedAddons?: string[]; intakeState?: string | null; catalogDesignId?: string | null;
  expectedUpdatedAt: string; intakeRevision?: number;
};

export function RequestActions({ id, status, projectId, contactName = "", requestedAddons = [], catalogDesignId,
  expectedUpdatedAt, intakeRevision }: Props) {
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [eventName, setEventName] = useState(contactName);
  const [design, setDesign] = useState(catalogDesignId ?? "");
  const [total, setTotal] = useState("");
  const [deposit, setDeposit] = useState("");
  const [addons, setAddons] = useState<CommercialAddonId[]>([]);
  const [scopeConfirmed, setScopeConfirmed] = useState(false);
  const router = useRouter();
  const run = (action: () => Promise<{ success: boolean }>) => startTransition(async () => {
    setMessage((await action()).success ? "Guardado" : "No se pudo guardar"); router.refresh();
  });
  return <div className="flex flex-col gap-5 rounded-xl border p-4">
    <label className="flex flex-col gap-2">Estado de la solicitud<select aria-label="Estado de la solicitud" value={status} disabled={pending} onChange={(event) => run(() => updateServiceRequestStatus(id, event.target.value))}>
      {["new", "contacted", "qualified", "converted", "in-production", "delivered", "rejected"].map((value) => <option key={value} disabled={value === "converted" && !projectId} value={value}>{value}</option>)}
    </select></label>
    <form className="flex flex-col gap-2" onSubmit={(event) => { event.preventDefault(); const note = new FormData(event.currentTarget).get("note"); run(() => addInternalNote(id, note)); }}><label>Nota interna<textarea name="note" required rows={3} className="block w-full rounded border p-2" /></label><button disabled={pending} className="self-start rounded border px-4 py-2">Guardar nota</button></form>
    {projectId ? <Link href={`/admin/projects/${projectId}`} className="underline">Abrir proyecto</Link> : status === "qualified" ? <form className="flex flex-col gap-4" onSubmit={(event) => {
      event.preventDefault();
      startTransition(async () => {
        const result = await convertServiceRequest({ requestId: id, eventName, catalogDesignId: design,
          agreedTotal: total ? Number(total) : null, depositAmount: deposit ? Number(deposit) : null,
          confirmedAddonIds: addons, expectedUpdatedAt, ...(intakeRevision !== undefined ? { intakeRevision } : {}) });
        setMessage(result.success ? "Pedido confirmado. Registra el pago y habilita el onboarding desde el proyecto." : result.error);
        if (result.success) router.refresh();
      });
    }}>
      <h3 className="font-medium">Confirmar alcance y pedido</h3>
      <p>Solicitados: {COMMERCIAL_ADDONS.filter((addon) => requestedAddons.includes(addon.id)).map((addon) => addon.label).join(" · ") || "Sin adicionales"}. Selecciona deliberadamente el alcance final.</p>
      <label>Nombre del evento<input required minLength={2} value={eventName} onChange={(event) => setEventName(event.target.value)} className="block min-h-11 w-full rounded border p-2" /></label>
      {catalogDesignId ? <p>Diseño: {getPortfolioFamily(catalogDesignId)?.name ?? catalogDesignId}</p> : <label>Diseño acordado<select required value={design} onChange={(event) => setDesign(event.target.value)} className="block min-h-11 w-full rounded border p-2"><option value="">Selecciona un diseño</option>{availablePortfolioDemos.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>}
      <p>Invitación base con WhatsApp incluida. RSVP Novi sustituye WhatsApp.</p>
      <fieldset className="flex flex-col gap-2"><legend>Servicios adicionales confirmados</legend>{COMMERCIAL_ADDONS.map((addon) => <label key={addon.id}><input type="checkbox" checked={addons.includes(addon.id)} onChange={(event) => setAddons(event.target.checked ? [...addons, addon.id] : addons.filter((id) => id !== addon.id))} /> {addon.label}</label>)}</fieldset>
      <label>Precio acordado (COP)<input type="number" min="0" value={total} onChange={(event) => setTotal(event.target.value)} className="block min-h-11 w-full rounded border p-2" /></label>
      <label>Anticipo requerido para activar (COP)<input type="number" min="0" value={deposit} onChange={(event) => setDeposit(event.target.value)} className="block min-h-11 w-full rounded border p-2" /><span className="text-sm">Vacío exige el total. El precio vacío queda pendiente y bloquea la activación.</span></label>
      <label><input type="checkbox" checked={scopeConfirmed} onChange={(event) => setScopeConfirmed(event.target.checked)} /> Confirmo el alcance final, incluso si es base sin addons</label>
      <button disabled={pending || !scopeConfirmed} className="min-h-11 rounded border px-4 py-2 disabled:opacity-50">Confirmar pedido</button>
    </form> : <p>Califica la solicitud para confirmar el pedido.</p>}
    <p role="status">{message}</p>
  </div>;
}
