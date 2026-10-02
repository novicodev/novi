"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { COMMERCIAL_ADDONS, type CommercialAddonId } from "@/lib/commercial/addons";
import { configurationParams } from "@/lib/commercial/configuration";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { FieldSet, FieldLegend, Field, FieldLabel } from "@/components/ui/field";
import { Checkbox } from "@/components/ui/checkbox";

const descriptions: Record<CommercialAddonId, string> = {
  music: "Una canción para acompañar tu invitación.",
  "photo-gallery": "Más fotografías para compartir tu historia.",
  "animated-envelope": "Una apertura animada para recibir a tus invitados.",
  "novi-rsvp": "Confirmaciones y gestión de invitados en Novi. Sustituye la confirmación por WhatsApp.",
};

export function ConfigureInvitation({ familySlug, variantSlug, eventType, initialAddons }: {
  familySlug: string; variantSlug: string; eventType?: string; initialAddons: CommercialAddonId[];
}) {
  const [addons, setAddons] = useState(initialAddons);
  const router = useRouter();
  return <form className="novi-onboarding flex flex-col gap-6" onSubmit={(event) => {
    event.preventDefault();
    const params = configurationParams(variantSlug, addons, eventType);
    params.set("family", familySlug);
    params.set("configured", "1");
    router.push(`/request?${params}`);
  }}>
    <Card><CardHeader><CardTitle>Invitación base incluida</CardTitle><CardDescription>Datos de tu evento, celebración, contenido, foto principal y confirmación por WhatsApp.</CardDescription></CardHeader></Card>
    <FieldSet><FieldLegend>Servicios adicionales</FieldLegend><div className="grid gap-3 sm:grid-cols-2">
      {COMMERCIAL_ADDONS.map((addon) => <Card key={addon.id}><CardHeader><CardTitle>{addon.label}</CardTitle><CardDescription>{descriptions[addon.id]}</CardDescription></CardHeader><CardContent>
        <Field orientation="horizontal"><Checkbox id={addon.id} checked={addons.includes(addon.id)} onCheckedChange={(checked) => setAddons(checked ? [...addons, addon.id] : addons.filter((id) => id !== addon.id))} /><FieldLabel htmlFor={addon.id}>Añadir {addon.label}</FieldLabel></Field>
      </CardContent></Card>)}
    </div></FieldSet>
    <p className="text-sm text-muted-foreground">Valor pendiente de confirmación. Tu selección se enviará para revisión.</p>
    <Button type="submit">Continuar</Button>
  </form>;
}
