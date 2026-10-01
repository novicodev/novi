"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { COMMERCIAL_ADDONS, type CommercialAddonId } from "@/lib/commercial/addons";
import { updateRequestIntakeIntent } from "@/lib/actions/request-intake";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldSet, FieldLegend, FieldGroup } from "@/components/ui/field";

export function RequestedServices({ token, revision, packageId, addonIds, packages }: { token: string; revision: number; packageId: string; addonIds: string[]; packages: { id: string; name: string }[] }) {
  const [selectedPackage, setSelectedPackage] = useState(packageId);
  const [addons, setAddons] = useState<CommercialAddonId[]>(addonIds as CommercialAddonId[]);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const router = useRouter();
  return <details className="mt-4 rounded-lg border p-4"><summary>Plan y servicios solicitados</summary><FieldGroup className="mt-4">
    <p className="text-sm text-muted-foreground">Solicitud de cotización. Guarda el paso actual antes de editar esta selección. Las respuestas guardadas se conservarán.</p>
    <Field><FieldLabel htmlFor="requested-plan">Plan solicitado</FieldLabel><select id="requested-plan" value={selectedPackage} onChange={(event) => setSelectedPackage(event.target.value)} className="min-h-11 rounded-lg border p-2">{packages.map((pkg) => <option key={pkg.id} value={pkg.id}>{pkg.name}</option>)}</select></Field>
    <FieldSet><FieldLegend>Servicios adicionales solicitados</FieldLegend>{COMMERCIAL_ADDONS.map((addon) => <label key={addon.id} className="flex items-center gap-3 text-sm"><input type="checkbox" checked={addons.includes(addon.id)} onChange={(event) => setAddons(event.target.checked ? [...addons, addon.id] : addons.filter((id) => id !== addon.id))} />{addon.label}</label>)}</FieldSet>
    <Button type="button" variant="outline" disabled={pending} onClick={() => startTransition(async () => {
      const saved = await updateRequestIntakeIntent({ token, expectedRevision: revision, requestedPackageId: selectedPackage, requestedAddons: addons });
      if (!saved.success) setMessage(saved.error); else { setMessage("Selección guardada."); router.refresh(); }
    })}>Guardar selección</Button>
    {message && <p role="status" className="text-sm">{message}</p>}
  </FieldGroup></details>;
}
