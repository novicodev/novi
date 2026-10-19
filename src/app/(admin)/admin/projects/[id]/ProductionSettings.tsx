"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { getProjectProductionSettings, saveProjectProductionSettings } from "@/invitations/runtime/productionActions";
import { defaultRosaSettings, type PrivateProductionSettings } from "@/invitations/runtime/productionSettings";
import { rosaCeremonialManifest } from "@/invitations/templates/rosa-ceremonial/v1/manifest";

type MediaOption = { id: string; filename: string; purpose: string | null; usage_consent_at: string | null; asset_intent?: string | null };

export function ProductionSettings({ projectId, assets }: { projectId: string; assets: MediaOption[] }) {
  const router = useRouter();
  const fieldId = useId();
  const [settings, setSettings] = useState<PrivateProductionSettings>(defaultRosaSettings);
  const [revision, setRevision] = useState(0);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    let active = true;
    getProjectProductionSettings(projectId).then((result) => {
      if (!active) return;
      if (!result.success) { setStatus("error"); setMessage(result.error); return; }
      setStatus(result.data.status);
      if (result.data.status === "ready") {
        setSettings(result.data.settings); setRevision(result.data.settings.revision);
      }
    }).catch(() => { if (active) { setStatus("error"); setMessage("No pudimos cargar la receta. Recarga el proyecto para reintentar."); } });
    return () => { active = false; };
  }, [projectId]);
  if (status === "shared") return null;
  if (status === "loading") return <p className="text-xs">Cargando receta…</p>;
  if (status !== "ready" && status !== "confirmation-required") return <p role="status" className="text-sm text-muted-foreground">{message || (status === "pending" ? "Diseño pendiente de adaptación. No hay receta compatible para producirlo." : "Receta inválida o release no disponible.")}</p>;
  const heroes = assets.filter((asset) => asset.purpose === "invitation" && asset.usage_consent_at && asset.asset_intent === "hero");
  return <FieldSet className="my-3 rounded-lg border p-3" disabled={pending}>
    <FieldLegend variant="label" className="px-1">{rosaCeremonialManifest.label}</FieldLegend>
    <p className="text-xs">{revision ? `Receta fijada · revisión ${revision}` : "Pendiente de confirmación del operador"}. Guardar requiere regenerar y aprobar antes de publicar.</p>
    <FieldGroup className="grid gap-3 sm:grid-cols-2">
      <Field data-disabled={pending}><FieldLabel htmlFor={`${fieldId}-palette`}>Paleta</FieldLabel><select id={`${fieldId}-palette`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50" value={settings.palette} onChange={(e) => setSettings({ ...settings, palette: e.target.value as PrivateProductionSettings["palette"] })}>{Object.keys(rosaCeremonialManifest.palettes).map((key) => <option key={key} value={key}>{key === "rosa-malva" ? "Rosa y malva" : "Marfil y ciruela"}</option>)}</select></Field>
      <Field data-disabled={pending}><FieldLabel htmlFor={`${fieldId}-typography`}>Tipografía</FieldLabel><select id={`${fieldId}-typography`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50" value={settings.typography} onChange={(e) => setSettings({ ...settings, typography: e.target.value as PrivateProductionSettings["typography"] })}>{Object.keys(rosaCeremonialManifest.typography).map((key) => <option key={key} value={key}>{key === "italianno-playfair" ? "Italianno / Playfair Display" : "Parisienne / Cormorant Garamond"}</option>)}</select></Field>
      <Field data-disabled={pending}><FieldLabel htmlFor={`${fieldId}-hero`}>Media del hero</FieldLabel><select id={`${fieldId}-hero`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50" value={settings.heroAssetId ?? ""} onChange={(e) => setSettings({ ...settings, heroAssetId: e.target.value || null })}><option value="">Arte Novi de la release</option>{heroes.map((asset) => <option key={asset.id} value={asset.id}>{asset.filename}</option>)}{settings.heroAssetId && !heroes.some((a) => a.id === settings.heroAssetId) ? <option value={settings.heroAssetId}>Media no disponible: selecciona otra</option> : null}</select></Field>
      <Field data-disabled={pending}><FieldLabel htmlFor={`${fieldId}-focal`}>Foco de media</FieldLabel><select id={`${fieldId}-focal`} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50" value={settings.heroFocalPoint} onChange={(e) => setSettings({ ...settings, heroFocalPoint: e.target.value as PrivateProductionSettings["heroFocalPoint"] })}>{["center", "top", "bottom"].map((key) => <option key={key} value={key}>{key === "center" ? "Centro" : key === "top" ? "Arriba" : "Abajo"}</option>)}</select></Field>
    </FieldGroup>
    <Field orientation="horizontal" data-disabled={pending}>
      <Checkbox id={`${fieldId}-confirm`} checked={confirmed} disabled={pending} onCheckedChange={(checked) => setConfirmed(checked === true)} />
      <FieldLabel htmlFor={`${fieldId}-confirm`}>Confirmo que Tul floral es la variante acordada del pedido y autorizo guardar estos ajustes.</FieldLabel>
    </Field>
    <p className="text-sm text-muted-foreground">Rosa v1 omite música, galería, sobre animado y Novi RSVP. Los addons contratados no habilitan funciones sin soporte. El contenido opcional ausente se omite; el brief creativo no cambia esta receta.</p>
    <Button type="button" variant="outline" size="sm" disabled={pending || !confirmed} className="w-fit" onClick={() => startTransition(async () => {
      const result = await saveProjectProductionSettings(projectId, revision, { ...settings, revision: revision + 1 });
      if (result.success) { setSettings(result.data); setRevision(result.data.revision); setStatus("ready"); setConfirmed(false); setMessage("Ajustes guardados. Regenera y vuelve a aprobar la configuración."); router.refresh(); }
      else setMessage(result.error);
    })}>{pending ? "Guardando…" : "Guardar ajustes de producción"}</Button>
    {message ? <p role="status" className="text-xs">{message}</p> : null}
  </FieldSet>;
}
