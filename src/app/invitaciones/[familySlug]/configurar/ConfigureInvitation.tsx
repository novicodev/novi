"use client";

import { browserAttribution, trackPublicEvent } from "@/lib/analytics/browser";
import { PublicEventSchema } from "@/lib/analytics/contracts";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CommercialAddonSelectionSchema, formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import { InvitationPriceSummary } from "@/components/InvitationPriceSummary";
import { configurationParams } from "@/lib/commercial/configuration";
import { offeredAddons } from "@/lib/commercial/eligibility";
import { Button } from "@/components/ui/button";
import { FieldSet, FieldLegend } from "@/components/ui/field";
export function ConfigureInvitation({ familySlug, variantSlug, eventType, initialAddons, onConfigured }: {
  familySlug: string; variantSlug: string; eventType?: string; initialAddons: CommercialAddonId[];
  onConfigured?: (addons: CommercialAddonId[]) => void;
}) {
  const [addons, setAddons] = useState(initialAddons);
  const router = useRouter();
  const incompatible = !CommercialAddonSelectionSchema.safeParse(addons).success;
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const event = PublicEventSchema.safeParse({ name: "StartConfiguration", occurrenceId: crypto.randomUUID(), payload: { designId: familySlug }, attribution: browserAttribution() });
    if (event.success) trackPublicEvent(event.data);
  }, [familySlug]);
  return <form className="flex flex-col gap-8" onSubmit={(event) => {
    event.preventDefault();
    if (incompatible) return;
    if (onConfigured) { onConfigured(addons); return; }
    const params = configurationParams(variantSlug, addons, eventType);
    params.set("family", familySlug);
    params.set("configured", "1");
    router.push(`/request?${params}`);
  }}>
    <section className="onboarding-form-section"><h2 className="onboarding-form-section-title">Ya viene incluido</h2><p className="mt-2 text-muted-foreground">Los datos del evento, tu mensaje, vestuario, regalos, la foto principal y la confirmación por WhatsApp.</p></section>
    <FieldSet className="onboarding-form-section"><FieldLegend className="onboarding-form-section-title">Servicios adicionales</FieldLegend><div className="grid gap-3 sm:grid-cols-2">
      {offeredAddons(familySlug).map((addon) => <div key={addon.id}
        className={`flex cursor-pointer flex-col gap-3 rounded-xl border p-5 transition-colors hover:border-ring focus-within:ring-2 focus-within:ring-ring/50 ${addons.includes(addon.id) ? "border-primary bg-[var(--onboarding-selected)]" : "border-border bg-card"}`}
        >
        <label className="flex cursor-pointer flex-col gap-3" onClick={(event) => { if (window.getSelection()?.toString()) event.preventDefault(); }}>
        <span className="flex items-start justify-between gap-3"><span className="text-lg font-semibold leading-snug">{addon.name}</span><span className="shrink-0 font-medium text-primary">+{formatAddonPrice(addon.price)}</span></span>
        <span id={`${addon.id}-description`} className="text-base text-muted-foreground">{addon.shortDescription}</span>
        {addon.id === "novi-rsvp" && <span className="text-sm text-muted-foreground">Reemplaza la confirmación por WhatsApp.</span>}
        <span className="flex min-h-11 items-center gap-3 text-base"><input type="checkbox" className="size-5 accent-[var(--primary)]" aria-label={`Añadir ${addon.name.toLocaleLowerCase("es-CO")}`} aria-describedby={`${addon.id}-description`} checked={addons.includes(addon.id)} onChange={(event) => {
          const selected = event.target.checked;
          setAddons((current) => selected ? [...current, addon.id] : current.filter((id) => id !== addon.id));
          const tracked = PublicEventSchema.safeParse({ name: "AddonSelected", occurrenceId: crypto.randomUUID(), payload: { designId: familySlug, addonId: addon.id, selected } });
          if (tracked.success) trackPublicEvent(tracked.data);
        }} />Añadir {addon.name.toLocaleLowerCase("es-CO")}</span>
        </label>
        {addon.demoUrl && <a href={addon.demoUrl} target="_blank" rel="noopener noreferrer" aria-label={`Ver demo de ${addon.name} (abre en otra pestaña)`} className="py-2 text-sm underline">Ver demo</a>}
      </div>)}
    </div></FieldSet>
    <div className="border-t border-border pt-6">
      {incompatible ? <p role="alert">Revisa la selección de servicios adicionales.</p> : <InvitationPriceSummary designId={familySlug} addons={addons} />}
      <p className="mt-3 text-muted-foreground">No tienes que pagar todavía. Cuando recibamos tu solicitud, te escribimos para confirmar contigo los extras y los detalles.</p>
    </div>
    <Button type="submit" disabled={incompatible}>Continuar</Button>
  </form>;
}
