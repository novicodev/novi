"use client";

import { browserAttribution } from "@/lib/analytics/browser";
import { RequestSuccess } from "./RequestSuccess";
import { ConfigureInvitation } from "@/app/invitaciones/[familySlug]/configurar/ConfigureInvitation";
import { InvitationPriceSummary } from "@/components/InvitationPriceSummary";
import { buildRequestQuote, type RequestQuote } from "@/lib/commercial/quote";
import type { CommercialAddonId } from "@/lib/commercial/addons";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LocalizedDateInput } from "@/components/ui/localized-date-input";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { completePhone } from "@/lib/forms/phone";
import { ServiceRequestSchema } from "@/lib/validation/service-request";
import { getPortfolioFamily, selectionLabel, storedSelectionLabel } from "@/lib/portfolio/catalog";
import { submitServiceRequest } from "@/lib/actions/service-requests";

const eventLabels = { boda: "Boda", xv: "15 años", cumpleanos: "Cumpleaños", "first-communion": "Primera Comunión", otro: "Otro" } as const;

type FormValues = {
  requestedAddons?: CommercialAddonId[];
  contactName: string;
  contactChannel: "whatsapp" | "email";
  contactValue: string;
  eventType: "boda" | "xv" | "cumpleanos" | "otro" | "first-communion";
  eventDate?: string;
  message?: string;
  consent: boolean;
  website?: string;
  familySlug?: string;
  variantSlug?: string;
};

type SelectedDesign = {
  familySlug: string;
  variantSlug: string;
};

export function RequestForm({
  selectedAddons = [],
  selectedDesign,
  selectedEventType,
  initialQuote,
}: {
  initialQuote?: RequestQuote;
  selectedAddons?: readonly CommercialAddonId[];
  selectedDesign?: SelectedDesign;
  selectedEventType?: FormValues["eventType"];
}) {
  const selectedFamily = selectedDesign ? getPortfolioFamily(selectedDesign.familySlug) : undefined;
  const eventTypes = selectedFamily?.requestEventTypes ?? Object.keys(eventLabels) as FormValues["eventType"][];
  const initialEventType = selectedEventType && eventTypes.includes(selectedEventType)
    ? selectedEventType : eventTypes[0];
  const [editing, setEditing] = useState(false);
  const [quote, setQuote] = useState(initialQuote);
  const [priceChanged, setPriceChanged] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitServiceRequest>> | null>(null);
  const { register, control, setValue, setError, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: {
      requestedAddons: [...selectedAddons],
      contactChannel: "whatsapp",
      eventType: initialEventType,
      familySlug: selectedDesign?.familySlug,
      variantSlug: selectedDesign?.variantSlug,
    },
  });
  const values = useWatch({ control });
  const addons = values.requestedAddons ?? [];
  const channel = useWatch({ control, name: "contactChannel" });
  const isEmail = channel === "email";
  const selectedVariant = selectedFamily?.variants.find(({ slug }) => slug === selectedDesign?.variantSlug);
  const messageMaxLength = selectedFamily && selectedVariant
    ? 500 - `Diseño elegido: ${selectionLabel(selectedFamily, selectedVariant)}\n\n`.length
    : 500;

  async function onSubmit(values: FormValues) {
    const key = idempotencyKey || `${globalThis.crypto.randomUUID()}${globalThis.crypto.randomUUID()}`;
    setIdempotencyKey(key);
    const contactValue = values.contactChannel === "whatsapp" ? completePhone(values.contactValue) ?? values.contactValue : values.contactValue;
    const input = { ...values, contactValue, eventDate: values.eventDate || undefined, honeypot: values.website ?? "", idempotencyKey: key, reviewedQuote: quote, attribution: browserAttribution() };
    const parsed = ServiceRequestSchema.safeParse(input);
    if (!parsed.success) {
      const messages: Partial<Record<keyof FormValues, string>> = {
        contactName: "Escribe tu nombre (entre 2 y 100 caracteres).",
        contactValue: isEmail ? "Escribe un email válido, por ejemplo nombre@correo.com." : "Escribe un número de WhatsApp válido, con código de país.",
        eventDate: "Selecciona una fecha válida.",
        eventType: "Selecciona un tipo de evento permitido para este diseño.",
        message: `Escribe un mensaje sin etiquetas HTML y de hasta ${messageMaxLength} caracteres.`,
        consent: "Acepta que Novi te contacte para enviar la solicitud.",
      };
      for (const [index, issue] of parsed.error.issues.entries()) {
        const name = issue.path[0] as keyof FormValues;
        setError(name, { type: "validate", message: messages[name] ?? "Revisa este campo." }, { shouldFocus: index === 0 });
      }
      return;
    }
    setResult(null);
    const response = await submitServiceRequest(input);
    setResult(response);
    if (!response.success && response.code === "QUOTE_REVIEW_REQUIRED" && response.quote) {
      setQuote(response.quote);
      setPriceChanged(true);
    }
  }

  if (result?.success) {
    return <RequestSuccess {...result.data} />;
  }

  return (
    <>
    {editing && selectedDesign && <ConfigureInvitation
      familySlug={selectedDesign.familySlug} variantSlug={selectedDesign.variantSlug}
      eventType={values.eventType} initialAddons={addons}
      onConfigured={(updated) => {
        setValue("requestedAddons", updated);
        setQuote(buildRequestQuote(selectedDesign.familySlug, selectedDesign.variantSlug, updated));
        setPriceChanged(false);
        setResult(null);
        setEditing(false);
      }}
    />}
    <form hidden={editing} noValidate onSubmit={handleSubmit(onSubmit)} className="request-form flex flex-col gap-8">
      <input type="hidden" {...register("familySlug")} />
      <input type="hidden" {...register("variantSlug")} />
      <FieldSet>
        <FieldLegend>Tu contacto</FieldLegend>
        <FieldDescription>Usaremos estos datos para responder a tu solicitud.</FieldDescription>
        <FieldGroup>
          <Field data-invalid={Boolean(errors.contactName)}>
            <FieldLabel htmlFor="request-name">Tu nombre</FieldLabel>
            <Input id="request-name" {...register("contactName")} autoComplete="name" placeholder="¿Cómo te llamas?" maxLength={100} aria-invalid={Boolean(errors.contactName)} aria-describedby={errors.contactName ? "request-name-error" : undefined} />
            <FieldError id="request-name-error" errors={[errors.contactName]} />
          </Field>
          <Field>
            <FieldLabel id="request-channel-label">¿Cómo prefieres que te contactemos?</FieldLabel>
            <input type="hidden" {...register("contactChannel")} />
            <Controller control={control} name="contactChannel" render={({ field }) => <ToggleGroup aria-labelledby="request-channel-label" variant="outline" value={[field.value]} onValueChange={(value) => { if (value[0]) field.onChange(value[0]); }} className="w-full"><ToggleGroupItem type="button" value="whatsapp" className="flex-1">WhatsApp</ToggleGroupItem><ToggleGroupItem type="button" value="email" className="flex-1">Email</ToggleGroupItem></ToggleGroup>} />
          </Field>
          <Field data-invalid={Boolean(errors.contactValue)}>
            <FieldLabel htmlFor="request-contact">{isEmail ? "Tu email" : "Tu número de WhatsApp"}</FieldLabel>
            <Input id="request-contact" {...register("contactValue", { onBlur: () => { const complete = !isEmail && completePhone(values.contactValue ?? ""); if (complete) setValue("contactValue", complete); } })} type={isEmail ? "email" : "tel"} inputMode={isEmail ? "email" : "tel"} autoComplete={isEmail ? "email" : "tel"} placeholder={isEmail ? "nombre@correo.com" : "Ej.: 300 123 4567"} maxLength={160} aria-invalid={Boolean(errors.contactValue)} aria-describedby={errors.contactValue ? "request-contact-error" : "request-contact-help"} />
            <FieldDescription id="request-contact-help">{isEmail ? "Te escribiremos a este correo." : "Si no es de Colombia, empieza por el indicativo del país, como +1."}</FieldDescription>
            <FieldError id="request-contact-error" errors={[errors.contactValue]} />
          </Field>
        </FieldGroup>
      </FieldSet>
      <FieldSet className="border-t border-border pt-7">
        <FieldLegend>Sobre tu evento</FieldLegend>
        <FieldGroup>
          <Field data-invalid={Boolean(errors.eventType)}>
            <FieldLabel htmlFor="request-event">Tipo de evento</FieldLabel>
            <select id="request-event" aria-label="Tipo de evento" className="onboarding-native-select min-h-11 w-full rounded-lg border border-input px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" aria-invalid={Boolean(errors.eventType)} aria-describedby={errors.eventType ? "request-event-error" : undefined} {...register("eventType")}>{eventTypes.map((type) => <option key={type} value={type}>{eventLabels[type]}</option>)}</select>
            <FieldError id="request-event-error" errors={[errors.eventType]} />
          </Field>
          <Field data-invalid={Boolean(errors.eventDate)}>
            <FieldLabel htmlFor="request-date">Fecha aproximada (opcional)</FieldLabel>
            <input type="hidden" {...register("eventDate")} />
            <Controller control={control} name="eventDate" render={({ field }) => <LocalizedDateInput id="request-date" value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} invalid={Boolean(errors.eventDate)} title="Fecha aproximada del evento" />} />
            <FieldDescription>Si todavía no la sabes, puedes dejarla pendiente.</FieldDescription>
            <FieldError errors={[errors.eventDate]} />
          </Field>
          <Field data-invalid={Boolean(errors.message)}>
            <FieldLabel htmlFor="request-message">¿Qué te gustaría contarnos? (opcional)</FieldLabel>
            <Textarea id="request-message" placeholder="Ideas, colores o algún detalle especial de tu invitación." {...register("message")} maxLength={messageMaxLength} rows={3} aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "request-message-error" : undefined} />
            <FieldError id="request-message-error" errors={[errors.message]} />
          </Field>
        </FieldGroup>
      </FieldSet>
      <Field data-invalid={Boolean(errors.consent)}>
        <label htmlFor="request-consent" className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-base leading-7"><input id="request-consent" type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--primary)]" {...register("consent")} aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "request-consent-error" : undefined} />Acepto que Novi me contacte sobre esta solicitud.</label>
        <FieldError id="request-consent-error" errors={[errors.consent]} />
      </Field>
      <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      {quote && <section aria-label="Resumen de tu solicitud" className="flex flex-col gap-4 border-t border-border pt-7">
        <h2 className="onboarding-form-section-title">Revisa tu solicitud</h2>
        <p>{storedSelectionLabel(quote.design, quote.variant)}</p>
        <p className="text-muted-foreground">{quote.addons.some((addon) => addon.id === "novi-rsvp") ? "RSVP Novi sustituye la confirmación por WhatsApp." : "Confirmación por WhatsApp incluida."}</p>
        <dl className="flex flex-col gap-2" aria-live="polite">
          <div className="flex justify-between gap-3"><dt>Evento</dt><dd>{{ boda: "Boda", xv: "15 años", cumpleanos: "Cumpleaños", "first-communion": "Primera Comunión", otro: "Otro" }[values.eventType ?? "boda"]}</dd></div>
          <div className="flex justify-between gap-3"><dt>Fecha</dt><dd>{values.eventDate ? values.eventDate.split("-").reverse().join("/") : "Por confirmar"}</dd></div>
        </dl>
        <InvitationPriceSummary designId={selectedDesign?.familySlug} addons={addons} quote={quote} />
        <p className="text-muted-foreground">Te escribimos para confirmar contigo los extras antes de acordar el pedido.</p>
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => setEditing(true)}>Volver a configurar</Button>
      </section>}
      {result?.success === false && <p role="alert" className="onboarding-status rounded-xl px-4 py-3" data-tone="error">{result.error}</p>}
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground">Revisaremos tu solicitud y te contactaremos. No tienes que pagar ahora.</p>
        <Button type="submit" disabled={isSubmitting} className="w-full">{isSubmitting ? "Enviando…" : priceChanged ? "Aceptar nuevo total y enviar solicitud" : "Enviar solicitud"}</Button>
      </div>
    </form>
    </>
  );
}
