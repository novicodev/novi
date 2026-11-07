"use client";

import { browserAttribution, trackPublicEvent } from "@/lib/analytics/browser";
import { PublicEventSchema } from "@/lib/analytics/contracts";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { COMMERCIAL_ADDONS, formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import { InvitationPriceSummary } from "@/components/InvitationPriceSummary";
import { publicAddonIds } from "@/lib/commercial/delivery";
import { configurationParams } from "@/lib/commercial/configuration";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FieldSet, FieldLegend } from "@/components/ui/field";
export function ConfigureInvitation({ familySlug, variantSlug, eventType, initialAddons, onConfigured }: {
  familySlug: string; variantSlug: string; eventType?: string; initialAddons: CommercialAddonId[];
  onConfigured?: (addons: CommercialAddonId[]) => void;
}) {
  const [addons, setAddons] = useState(initialAddons);
  const router = useRouter();
  const allowed = publicAddonIds(familySlug, variantSlug);
  const incompatible = addons.some((id) => !allowed.includes(id));
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const event = PublicEventSchema.safeParse({ name: "StartConfiguration", occurrenceId: crypto.randomUUID(), payload: { designId: familySlug }, attribution: browserAttribution() });
    if (event.success) trackPublicEvent(event.data);
  }, [familySlug]);
  return <form className="novi-onboarding flex flex-col gap-6" onSubmit={(event) => {
    event.preventDefault();
    if (incompatible) return;
    if (onConfigured) { onConfigured(addons); return; }
    const params = configurationParams(variantSlug, addons, eventType);
    params.set("family", familySlug);
    params.set("configured", "1");
    router.push(`/request?${params}`);
  }}>
    <Card><CardHeader><CardTitle>Invitación base incluida</CardTitle><CardDescription>Datos de tu evento, celebración, contenido, foto principal y confirmación por WhatsApp.</CardDescription></CardHeader></Card>
    <FieldSet><FieldLegend>Servicios adicionales</FieldLegend><div className="grid gap-3 sm:grid-cols-2">
      {COMMERCIAL_ADDONS.map((addon) => <div key={addon.id}
        className={`flex cursor-pointer flex-col gap-3 rounded-xl border p-5 transition-colors hover:border-ring focus-within:ring-2 focus-within:ring-ring/50 ${addons.includes(addon.id) ? "border-ring bg-muted/40" : "border-border bg-card"}`}
        >
        <label className="flex cursor-pointer flex-col gap-3" onClick={(event) => { if (window.getSelection()?.toString()) event.preventDefault(); }}>
        <span className="flex items-start justify-between gap-3"><span className="font-medium">{addon.name}</span><span className="shrink-0 text-sm font-medium text-muted-foreground">+{formatAddonPrice(addon.price)}</span></span>
        <span id={`${addon.id}-description`} className="text-sm text-muted-foreground">{addon.shortDescription}</span>
        {!allowed.includes(addon.id) && <span className="text-xs text-muted-foreground">No disponible para este diseño y variante.</span>}
        {addon.id === "novi-rsvp" && <span className="text-xs text-muted-foreground">Reemplaza la confirmación por WhatsApp.</span>}
        <span className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-[var(--ink)]" aria-label={`Añadir ${addon.name.toLocaleLowerCase("es-CO")}`} aria-describedby={`${addon.id}-description`} checked={addons.includes(addon.id)} disabled={!allowed.includes(addon.id) && !addons.includes(addon.id)} onChange={(event) => {
          const selected = event.target.checked;
          setAddons((current) => selected ? [...current, addon.id] : current.filter((id) => id !== addon.id));
          const tracked = PublicEventSchema.safeParse({ name: "AddonSelected", occurrenceId: crypto.randomUUID(), payload: { designId: familySlug, addonId: addon.id, selected } });
          if (tracked.success) trackPublicEvent(tracked.data);
        }} />Añadir {addon.name.toLocaleLowerCase("es-CO")}</span>
        </label>
        {addon.demoUrl && <a href={addon.demoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver demo de ${addon.name} (abre en otra pestaña)`} className="py-2 text-sm underline">Ver demo</a>}
      </div>)}
    </div></FieldSet>
    <div className="border-t border-border pt-4">
      {incompatible ? <p role="alert">La selección contiene extras no disponibles. Retíralos explícitamente antes de continuar.</p> : <InvitationPriceSummary addons={addons} />}
      <p className="mt-2 text-sm text-muted-foreground">No tienes que pagar todavía. Revisaremos tu solicitud antes de continuar.</p>
    </div>
    <Button type="submit" disabled={incompatible}>Continuar</Button>
  </form>;
}
