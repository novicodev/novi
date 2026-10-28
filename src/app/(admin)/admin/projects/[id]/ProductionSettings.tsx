"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { getProjectProductionSettings, saveProjectProductionSettings } from "@/invitations/runtime/productionActions";
import { defaultRosaSettings, type PrivateProductionSettings } from "@/invitations/runtime/productionSettings";
import { xvRomanticoManifest } from "@/invitations/templates/xv-romantico/v1/manifest";
import { rosaCeremonialManifest } from "@/invitations/templates/rosa-ceremonial/v1/manifest";
import { COMMERCIAL_ENTITLEMENT_LABELS } from "@/lib/commercial/entitlements";

type MediaOption = { id: string; filename: string; mime_type: string; purpose: string | null; usage_consent_at: string | null; asset_intent?: string | null };
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50";

export function ProductionSettings({ projectId, assets, capabilities = [], onAvailabilityChange }: {
  projectId: string;
  assets: MediaOption[];
  capabilities?: string[];
  onAvailabilityChange?: (blocked: boolean) => void;
}) {
  const router = useRouter();
  const fieldId = useId();
  const [settings, setSettings] = useState<PrivateProductionSettings>(defaultRosaSettings);
  const [media, setMedia] = useState({ heroAssetId: null as string | null, heroFocalPoint: "center" as PrivateProductionSettings["heroFocalPoint"] });
  const [countdownVariant, setCountdownVariant] = useState<"classic" | "editorial">("classic");
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, startTransition] = useTransition();
  const revision = status === "ready" ? settings.revision : 0;
  const dirty = countdownVariant !== (settings.countdownVariant ?? "classic") || media.heroAssetId !== settings.heroAssetId || media.heroFocalPoint !== settings.heroFocalPoint;
  const blocked = status !== "shared" && status !== "legacy" && (status !== "ready" || pending || dirty);
  useEffect(() => { onAvailabilityChange?.(blocked); }, [blocked, onAvailabilityChange]);
  useEffect(() => {
    let active = true;
    getProjectProductionSettings(projectId).then((result) => {
      if (!active) return;
      if (!result.success) { setStatus("error"); setMessage(result.error); return; }
      setStatus(result.data.status);
      if (result.data.status === "ready" || (result.data.status === "confirmation-required" && result.data.settings)) {
        setSettings(result.data.settings!);
        setCountdownVariant(result.data.settings!.countdownVariant ?? "classic");
        setMedia({ heroAssetId: result.data.settings!.heroAssetId, heroFocalPoint: result.data.settings!.heroFocalPoint });
      }
    }).catch(() => { if (active) { setStatus("error"); setMessage("No pudimos cargar el diseño. Recarga el proyecto para reintentar."); } });
    return () => { active = false; };
  }, [projectId]);
  if (status === "shared" || status === "legacy") return null;
  if (status === "loading") return <p className="text-sm">Cargando diseño…</p>;
  if (status !== "ready" && status !== "confirmation-required") return <p role="status" className="text-sm text-muted-foreground">{message || (status === "pending" ? "Diseño pendiente de adaptación. No hay una versión compatible para producirlo." : "El diseño guardado no está disponible. Requiere revisión del equipo.")}</p>;
  const manifest = settings.release.implementationKey === "xv-romantico" ? xvRomanticoManifest : rosaCeremonialManifest;
  const variantLabel = settings.variant === "jardin-floral" ? "Jardín floral" : "Tul floral";
  const heroes = assets.filter((asset) => asset.purpose === "invitation" && asset.usage_consent_at && asset.asset_intent === "hero" && ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(asset.mime_type));
  const unsupported = (["music", "gallery", "envelopeMotion", "giftRegistry"] as const)
    .filter((id) => capabilities.includes(id)).map((id) => COMMERCIAL_ENTITLEMENT_LABELS[id]);
  return <FieldSet className="my-3 rounded-lg border p-3" disabled={pending}>
    <FieldLegend variant="label" className="px-1">{manifest.label}</FieldLegend>
    <p className="text-sm">{revision ? "Diseño confirmado. Su presentación está definida por el template." : `Confirma que ${variantLabel} es la variante acordada antes de producir.`}</p>
    {/* Viewport breakpoints suffice here; inline-size containment hides stable controls after media changes in Chromium. */}
    <FieldGroup className="grid gap-3 sm:grid-cols-2" style={{ containerType: "normal" }}>
      <Field data-disabled={pending}>
        <FieldLabel htmlFor={`${fieldId}-hero`}>Fotografía</FieldLabel>
        <select id={`${fieldId}-hero`} className={selectClass} value={media.heroAssetId ?? ""} onChange={(e) => { setMessage(""); setMedia({ ...media, heroAssetId: e.target.value || null, ...(!e.target.value ? { heroFocalPoint: "center" } : {}) }); }}>
          <option value="">Arte del diseño, sin fotografía</option>
          {heroes.map((asset) => <option key={asset.id} value={asset.id}>{asset.filename}</option>)}
          {media.heroAssetId && !heroes.some((a) => a.id === media.heroAssetId) ? <option value={media.heroAssetId}>Fotografía no disponible: selecciona otra</option> : null}
        </select>
      </Field>
      {media.heroAssetId ? <Field data-disabled={pending}>
        <FieldLabel htmlFor={`${fieldId}-focal`}>Foco de la fotografía</FieldLabel>
        <select id={`${fieldId}-focal`} className={selectClass} value={media.heroFocalPoint} onChange={(e) => { setMessage(""); setMedia({ ...media, heroFocalPoint: e.target.value as PrivateProductionSettings["heroFocalPoint"] }); }}>
          <option value="center">Centro</option><option value="top">Arriba</option><option value="bottom">Abajo</option>
        </select>
      </Field> : null}
      {manifest.components.countdown.supported.length > 1 ? <Field data-disabled={pending}>
        <FieldLabel htmlFor={`${fieldId}-countdown`}>Cuenta regresiva</FieldLabel>
        <NativeSelect id={`${fieldId}-countdown`} className="w-full" value={countdownVariant} onChange={(e) => { setMessage(""); setCountdownVariant(e.target.value as "classic" | "editorial"); }}>
          {manifest.components.countdown.supported.map((variant) => <NativeSelectOption key={variant} value={variant}>{variant === "classic" ? "Clásica" : "Editorial"}</NativeSelectOption>)}
        </NativeSelect>
      </Field> : null}
    </FieldGroup>
    {!revision ? <Field orientation="horizontal" data-disabled={pending}>
      <Checkbox id={`${fieldId}-confirm`} checked={confirmed} disabled={pending} onCheckedChange={(checked) => setConfirmed(checked === true)} />
      <FieldLabel htmlFor={`${fieldId}-confirm`}>Confirmo que {variantLabel} es la variante acordada del pedido.</FieldLabel>
    </Field> : null}
    {unsupported.length ? <p className="text-sm text-muted-foreground">Servicios contratados que esta versión no ejecuta: {unsupported.join(", ")}. Requieren revisión antes de la entrega.</p> : null}
    {dirty ? <p className="text-sm">Hay ajustes sin guardar. Guárdalos antes de generar, aprobar o publicar.</p> : null}
    <Button type="button" variant="outline" size="sm" disabled={pending || (!revision && !confirmed) || (revision > 0 && !dirty)} className="w-fit" onClick={() => startTransition(async () => {
      setMessage("");
      const result = await saveProjectProductionSettings(projectId, revision, { ...settings, ...media, countdownVariant, revision: revision + 1 });
      if (result.success) {
        setSettings(result.data); setStatus("ready"); setConfirmed(false); setConflict(false);
        setMessage("Ajustes guardados. Genera y revisa la invitación antes de aprobarla."); router.refresh();
      } else { setMessage(result.error); setConflict(result.code === "CONFLICT"); }
    })}>{pending ? "Guardando…" : revision ? "Guardar ajustes" : "Confirmar diseño y guardar"}</Button>
    {message ? <p role="status" className="text-sm">{message}</p> : null}
    {conflict ? <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => window.location.reload()}>Recargar proyecto</Button> : null}
  </FieldSet>;
}
