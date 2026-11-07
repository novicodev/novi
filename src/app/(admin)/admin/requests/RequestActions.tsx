"use client";

import { suggestEventSlug } from "@/lib/slug";
import { EventSlugSchema } from "@/lib/validation/event-slug";
import { Field, FieldGroup, FieldLabel, FieldDescription, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addInternalNote, updateServiceRequestStatus } from "@/lib/actions/service-request-admin";
import { convertServiceRequest } from "@/lib/actions/project-onboarding-admin";
import { availablePortfolioDemos, getPortfolioFamily } from "@/lib/portfolio/catalog";
import { COMMERCIAL_ADDONS, formatAddonPrice, type CommercialAddonId } from "@/lib/commercial/addons";
import { BASE_INVITATION, invitationSelectionPrice } from "@/lib/commercial/pricing";
import type { RequestQuote } from "@/lib/commercial/quote";
import { productionManifestForSelection } from "@/invitations/runtime/productionSettings";
import { publicAddonIds } from "@/lib/commercial/delivery";
import { OrderScopeSchema, paymentToStart, type PaymentMode } from "@/lib/commercial/order";

const STATUS_LABELS: Record<string, string> = {
  new: "Nueva", contacted: "Contactada", qualified: "Calificada", converted: "Convertida",
  "in-production": "En producción", delivered: "Entregada", rejected: "Descartada",
};
const inputClass = "block min-h-11 w-full rounded-lg border bg-transparent p-2";
const cardClass = "space-y-5 rounded-xl border bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950";

type Props = {
  id: string; status: string; projectId?: string | null; contactName?: string;
  contactChannel?: string | null; contactValue?: string | null; eventType?: string | null; eventDate?: string | null;
  quote?: RequestQuote | null; requestedAddons?: string[]; intakeState?: string | null; catalogDesignId?: string | null;
  expectedUpdatedAt: string; intakeRevision?: number; children?: ReactNode;
};

export function RequestActions({ id, status, projectId, contactName = "", requestedAddons = [], catalogDesignId, quote,
  expectedUpdatedAt, intakeRevision, children }: Props) {
  const [crmMessage, setCrmMessage] = useState("");
  const [orderMessage, setOrderMessage] = useState("");
  const [crmPending, startTransition] = useTransition();
  const [orderPending, startOrderTransition] = useTransition();
  const pending = crmPending || orderPending;
  const submitting = useRef(false);
  const [confirmed, setConfirmed] = useState(false);
  const [eventName, setEventName] = useState(contactName);
  const [customSlug, setCustomSlug] = useState<string | null>(null);
  const eventSlug = customSlug ?? suggestEventSlug(eventName);
  const slugResult = EventSlugSchema.safeParse(eventSlug);
  const initialDesign = quote?.design.id ?? catalogDesignId ?? "";
  const initialAddons = quote?.addons.map((addon) => addon.id) ?? requestedAddons;
  const quotedPriceChanged = quote != null && quote.total !== invitationSelectionPrice(quote.addons.map((addon) => addon.id)).total;
  const [design, setDesign] = useState(initialDesign);
  const [variant, setVariant] = useState(quote?.variant.id ?? "");
  const [destination, setDestination] = useState("");
  const [availabilityEvidence, setAvailabilityEvidence] = useState("");
  const [astroConfirmed, setAstroConfirmed] = useState(false);
  const manifest = productionManifestForSelection(design, variant);
  const allowedAddons = destination === "novi" ? publicAddonIds(design, variant) : [];
  const resetAvailability = () => { setAstroConfirmed(false); setAvailabilityEvidence(""); };
  const [addons, setAddons] = useState<CommercialAddonId[]>(() => COMMERCIAL_ADDONS
    .filter((addon) => initialAddons.includes(addon.id)).map((addon) => addon.id));
  const [adjusting, setAdjusting] = useState(quotedPriceChanged);
  const [agreedInput, setAgreedInput] = useState(quote ? String(quote.total) : "");
  const [reason, setReason] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("full");
  const [customDeposit, setCustomDeposit] = useState("");
  const router = useRouter();
  const price = invitationSelectionPrice(addons);
  const agreed = adjusting ? (agreedInput === "" ? NaN : Number(agreedInput)) : price.total;
  const deposit = paymentToStart(agreed, paymentMode, customDeposit === "" ? null : Number(customDeposit));
  const scope = {
    eventName, catalogDesignId: design, variantSlug: variant, confirmedAddonIds: addons,
    delivery: destination === "astro" ? { destination, ...(astroConfirmed && addons.length ? { availabilityEvidence } : {}) }
      : { destination, release: manifest?.release },
    agreedTotal: adjusting ? agreed : null,
    ...(adjusting && agreed !== price.total ? { adjustmentReason: reason } : {}),
    paymentMode,
    ...(paymentMode === "custom" ? { customDeposit: customDeposit === "" ? null : Number(customDeposit) } : {}),
  };
  const valid = OrderScopeSchema.safeParse(scope).success && slugResult.success;
  const run = (action: () => Promise<{ success: boolean }>, successMessage: string) => startTransition(async () => {
    try {
      const result = await action();
      setCrmMessage(result.success ? successMessage : "No se pudo guardar. Intenta de nuevo.");
      if (result.success) router.refresh();
    } catch { setCrmMessage("No se pudo guardar. Intenta de nuevo."); }
  });

  return <div className="space-y-6">
    <section aria-labelledby="request-heading" className={cardClass}>
      <h2 id="request-heading" className="text-lg font-semibold">Solicitud</h2>
      {children}
      <label className="flex flex-col gap-2 text-sm font-medium">Estado de la solicitud
        <select className={inputClass} value={status} disabled={pending} onChange={(event) => run(() => updateServiceRequestStatus(id, event.target.value), "Estado actualizado.")}>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} disabled={value === "converted" && !projectId} value={value}>{label}</option>)}
        </select>
      </label>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault(); const note = new FormData(event.currentTarget).get("note");
        run(() => addInternalNote(id, note), "Nota guardada.");
      }}>
        <label className="block space-y-2 text-sm font-medium"><span>Nota interna</span><textarea name="note" required maxLength={2000} disabled={pending} rows={3} className={inputClass} /></label>
        <button disabled={pending} className="min-h-11 rounded-lg border px-4 py-2 text-sm disabled:opacity-50">Guardar nota</button>
      </form>
      {crmMessage && <p role="status" className="text-sm text-zinc-500">{crmMessage}</p>}
    </section>
    <section aria-labelledby="order-heading" className={cardClass}>
      <div><h2 id="order-heading" className="text-lg font-semibold">Pedido</h2><p className="mt-1 text-sm text-zinc-500">Alcance del pedido</p></div>
      {projectId ? <Link href={`/admin/projects/${projectId}`} className="underline">Abrir proyecto</Link> : status === "qualified" ? <form className="space-y-5" onSubmit={(event) => {
        event.preventDefault();
        if (!valid || submitting.current || confirmed) return;
        submitting.current = true;
        startOrderTransition(async () => {
          try {
            const result = await convertServiceRequest({ ...scope, eventSlug, requestId: id, expectedUpdatedAt,
              ...(intakeRevision !== undefined ? { intakeRevision } : {}) });
            setOrderMessage(result.success ? `Pedido confirmado.${result.data.slug ? ` Dirección: /${result.data.slug}.` : ""} Registra el pago y habilita el onboarding desde el proyecto.` : result.error);
            if (result.success) { setConfirmed(true); router.refresh(); }
          } catch { setOrderMessage("No pudimos confirmar el pedido. Recarga y revisa su estado."); }
          finally { submitting.current = false; }
        });
      }}>
        <fieldset disabled={pending || confirmed} className="space-y-5">
          {quotedPriceChanged && <p className="text-sm text-zinc-500">El precio actual difiere de la cotización guardada. Revisa el importe acordado y registra el motivo del ajuste si conservas el precio anterior.</p>}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="confirmed-event-name">Nombre del evento</FieldLabel>
              <Input id="confirmed-event-name" required minLength={2} maxLength={100} value={eventName} onChange={(event) => setEventName(event.target.value)} />
            </Field>
            <Field data-invalid={!slugResult.success}>
              <FieldLabel htmlFor="event-slug">Dirección de la invitación</FieldLabel>
              <Input id="event-slug" required minLength={3} maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={eventSlug} onChange={(event) => setCustomSlug(event.target.value)} aria-invalid={!slugResult.success} aria-describedby="event-slug-help event-slug-error" />
              <FieldDescription id="event-slug-help">Se sugiere a partir del nombre del evento. Si ya existe, añadiremos -2, -3… al confirmar. La dirección quedará fija.</FieldDescription>
              {!slugResult.success && <FieldError id="event-slug-error">{slugResult.error.issues[0].message}</FieldError>}
              {customSlug !== null && <Button type="button" variant="link" onClick={() => setCustomSlug(null)}>Usar nombre del evento</Button>}
            </Field>
          </FieldGroup>
          <label className="block space-y-2 text-sm font-medium"><span>Diseño seleccionado</span><select required value={design} onChange={(event) => { setDesign(event.target.value); setVariant(""); resetAvailability(); }} className={inputClass}>
            <option value="">Selecciona un diseño</option>
            {initialDesign && !availablePortfolioDemos.some((item) => item.slug === initialDesign) && <option value={initialDesign}>{quote?.design.name ?? getPortfolioFamily(initialDesign)?.name ?? initialDesign}</option>}
            {availablePortfolioDemos.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
          </select></label>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="confirmed-variant">Variante confirmada</FieldLabel>
              <NativeSelect id="confirmed-variant" required className="w-full [&>select]:min-h-11" value={variant} onChange={(event) => { setVariant(event.target.value); resetAvailability(); }}>
                <option value="">Selecciona una variante</option>
                {getPortfolioFamily(design)?.variants.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="delivery-destination">Destino de entrega</FieldLabel>
              <NativeSelect id="delivery-destination" required className="w-full [&>select]:min-h-11" value={destination} onChange={(event) => { setDestination(event.target.value); resetAvailability(); }}>
                <option value="">Por confirmar</option><option value="novi">Producción Novi</option><option value="astro">Entrega Astro</option>
              </NativeSelect>
            </Field>
          </FieldGroup>
          {destination === "novi" && <p role="status" className="text-sm">{manifest ? `Receta confirmada: ${manifest.label}` : "No existe una receta Novi compatible con esta selección."}</p>}
          {destination === "astro" && addons.length > 0 && <FieldGroup className="rounded-lg border p-4">
            <Field orientation="horizontal">
              <Checkbox id="astro-availability-confirmed" checked={astroConfirmed} onCheckedChange={(checked) => setAstroConfirmed(checked === true)} />
              <FieldLabel htmlFor="astro-availability-confirmed">Confirmé la disponibilidad de todos los extras seleccionados para este diseño y variante Astro.</FieldLabel>
            </Field>
            <Field>
              <FieldLabel htmlFor="astro-availability-evidence">Evidencia de disponibilidad Astro</FieldLabel>
              <Textarea id="astro-availability-evidence" minLength={20} maxLength={1000} value={availabilityEvidence} onChange={(event) => setAvailabilityEvidence(event.target.value)} placeholder="Registra qué entrega revisaste y cómo comprobaste cada extra." />
            </Field>
          </FieldGroup>}
          <div className="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900"><p className="font-medium">✓ {BASE_INVITATION.name}</p><p className="mt-1 text-zinc-500">Confirmación por WhatsApp incluida.</p></div>
          <fieldset className="space-y-2"><legend className="mb-2 text-sm font-medium">Extras</legend>
            {COMMERCIAL_ADDONS.map((addon) => <label key={addon.id} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input type="checkbox" className="mt-1 size-4 shrink-0 accent-primary" checked={addons.includes(addon.id)} disabled={!destination || (destination === "novi" && !allowedAddons.includes(addon.id) && !addons.includes(addon.id))} onChange={(event) => { resetAvailability(); setAddons((current) => event.target.checked ? [...current, addon.id] : current.filter((id) => id !== addon.id)); }} />
              <span className="min-w-0 flex-1"><span className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm font-medium"><span>{addon.name}</span><span>+{formatAddonPrice(addon.price)} COP</span></span>
                <span className="mt-1 block text-sm text-zinc-500">{addon.shortDescription}</span>
                {addon.id === "novi-rsvp" && addons.includes(addon.id) && <span className="mt-1 block text-xs text-zinc-500">Reemplaza la confirmación por WhatsApp incluida en la invitación base.</span>}
              </span>
            </label>)}
          </fieldset>
          <div className="space-y-3 rounded-lg bg-zinc-50 p-4 text-sm dark:bg-zinc-900" aria-live="polite">
            <div className="flex justify-between gap-3"><span>Invitación base</span><span>{formatAddonPrice(price.base)}</span></div>
            {COMMERCIAL_ADDONS.filter((addon) => addons.includes(addon.id)).map((addon) => <div key={addon.id} className="flex justify-between gap-3"><span>{addon.name}</span><span>+{formatAddonPrice(addon.price)}</span></div>)}
            <div className="flex justify-between gap-3 border-t pt-3 font-semibold"><span>{adjusting ? "Precio calculado" : "Total del pedido"}</span><span>{formatAddonPrice(price.total)} COP</span></div>
          </div>
          {!valid && destination && <p role="alert" className="text-sm">Revisa la variante, disponibilidad de extras y condiciones del pedido. No se eliminarán extras automáticamente.</p>}
          <button type="button" className="text-sm underline underline-offset-4" onClick={() => { setAdjusting(!adjusting); setAgreedInput(String(price.total)); setReason(""); }}>{adjusting ? "Usar precio calculado" : "Ajustar precio"}</button>
          {adjusting && <div className="space-y-3 rounded-lg border p-4">
            <label className="block space-y-2 text-sm font-medium"><span>Precio acordado (COP)</span><input type="number" required min="0" max="9999999999999" step="1" value={agreedInput} onChange={(event) => setAgreedInput(event.target.value)} className={inputClass} /></label>
            <label className="block space-y-2 text-sm font-medium"><span>Motivo del ajuste</span><textarea required={agreed !== price.total} minLength={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass} /></label>
          </div>}
          <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium">Pago para iniciar</legend>
            <div className="flex flex-wrap gap-3">{([["full", "Pago completo"], ["half", "Anticipo 50%"], ["custom", "Personalizado"]] as const).map(([value, label]) => <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm"><input type="radio" name="paymentMode" value={value} checked={paymentMode === value} onChange={() => setPaymentMode(value)} />{label}</label>)}</div>
            {paymentMode === "custom" && <label className="block space-y-2 text-sm"><span>Monto para iniciar (COP)</span><input type="number" required min="0" max={Number.isFinite(agreed) ? agreed : 0} step="1" value={customDeposit} onChange={(event) => setCustomDeposit(event.target.value)} className={inputClass} /></label>}
            <div className="space-y-2 text-sm" aria-live="polite"><p className="flex justify-between gap-3"><span>Total del pedido</span><strong>{Number.isFinite(agreed) ? `${formatAddonPrice(agreed)} COP` : "Por definir"}</strong></p><p className="flex justify-between gap-3"><span>Pago para iniciar</span><strong>{deposit != null && Number.isFinite(deposit) ? `${formatAddonPrice(deposit)} COP` : "Por definir"}</strong></p></div>
          </fieldset>
        </fieldset>
        <button disabled={pending || confirmed || !valid} className="min-h-11 w-full rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-50">{orderPending ? "Confirmando…" : "Confirmar pedido"}</button>
      </form> : <p className="text-sm text-zinc-500">Califica la solicitud para confirmar el pedido.</p>}
      {orderMessage && <p role="status" className="text-sm">{orderMessage}</p>}
    </section>
  </div>;
}
