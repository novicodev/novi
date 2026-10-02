"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setInternalProjectGrant } from "@/lib/actions/project-onboarding-admin";
import { COMMERCIAL_ENTITLEMENT_IDS, COMMERCIAL_ENTITLEMENT_LABELS, type CommercialEntitlementId } from "@/lib/commercial/entitlements";

export function InternalGrantsForm({ projectId, capabilities }: { projectId: string; capabilities: string[] }) {
  const [entitlement, setEntitlement] = useState<CommercialEntitlementId>("giftRegistry");
  const [enabled, setEnabled] = useState(true);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return <details className="mt-6 rounded-xl border p-4"><summary className="cursor-pointer text-sm font-medium">Permisos internos y auditoría</summary><form className="mt-4 flex flex-col gap-3 text-sm" onSubmit={(event) => {
    event.preventDefault(); startTransition(async () => { const result = await setInternalProjectGrant({ projectId, entitlement, enabled, reason }); setMessage(result.success ? "Permiso actualizado con auditoría" : result.error); if (result.success) router.refresh(); });
  }}><p>Efectivos: {COMMERCIAL_ENTITLEMENT_IDS.filter((id) => capabilities.includes(id)).map((id) => COMMERCIAL_ENTITLEMENT_LABELS[id]).join(" · ")}. Estos permisos internos no son productos públicos. Retirar afecta sólo grants manuales.</p>
    <label>Permiso<select value={entitlement} onChange={(event) => setEntitlement(event.target.value as CommercialEntitlementId)}>{COMMERCIAL_ENTITLEMENT_IDS.map((id) => <option key={id} value={id}>{COMMERCIAL_ENTITLEMENT_LABELS[id]}</option>)}</select></label>
    <label>Operación<select value={String(enabled)} onChange={(event) => setEnabled(event.target.value === "true")}><option value="true">Conceder grant interno</option><option value="false">Retirar grant interno</option></select></label>
    <label>Motivo auditado<textarea required minLength={10} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className="block w-full rounded border p-2" /></label><button disabled={pending} className="self-start rounded border px-4 py-2">Guardar permiso</button><p role="status">{message}</p>
  </form></details>;
}
