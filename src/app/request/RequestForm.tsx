"use client";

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
import { ServiceRequestSchema } from "@/lib/validation/service-request";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { submitServiceRequest } from "@/lib/actions/service-requests";

type FormValues = {
  requestedAddons?: CommercialAddonId[];
  contactName: string;
  contactChannel: "whatsapp" | "email";
  contactValue: string;
  eventType: "boda" | "xv" | "cumpleanos" | "otro";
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
  const [editing, setEditing] = useState(false);
  const [quote, setQuote] = useState(initialQuote);
  const [priceChanged, setPriceChanged] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitServiceRequest>> | null>(null);
  const { register, control, setValue, setError, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: {
      requestedAddons: [...selectedAddons],
      contactChannel: "whatsapp",
      eventType: selectedEventType ?? "boda",
      familySlug: selectedDesign?.familySlug,
      variantSlug: selectedDesign?.variantSlug,
    },
  });
  const values = useWatch({ control });
  const addons = values.requestedAddons ?? [];
  const channel = useWatch({ control, name: "contactChannel" });
  const isEmail = channel === "email";
  const selectedFamily = selectedDesign ? getPortfolioFamily(selectedDesign.familySlug) : undefined;
  const selectedVariant = selectedFamily?.variants.find(({ slug }) => slug === selectedDesign?.variantSlug);
  const messageMaxLength = selectedFamily && selectedVariant
    ? 500 - `Diseño elegido: ${selectedFamily.name} · ${selectedVariant.name}\n\n`.length
    : 500;

  async function onSubmit(values: FormValues) {
    const key = idempotencyKey || `${globalThis.crypto.randomUUID()}${globalThis.crypto.randomUUID()}`;
    setIdempotencyKey(key);
    const input = { ...values, eventDate: values.eventDate || undefined, honeypot: values.website ?? "", idempotencyKey: key, reviewedQuote: quote };
    const parsed = ServiceRequestSchema.safeParse(input);
    if (!parsed.success) {
      const messages: Partial<Record<keyof FormValues, string>> = {
        contactName: "Escribe tu nombre (entre 2 y 100 caracteres).",
        contactValue: isEmail ? "Escribe un email válido, por ejemplo nombre@correo.com." : "Escribe un número de WhatsApp válido, con código de país.",
        eventDate: "Selecciona una fecha válida.",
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
    return (
      <div role="status" className="flex flex-col gap-6 border-t border-[var(--line)] pt-8">
        <h2 className="text-2xl font-medium">Recibimos tu solicitud</h2>
        <p>Novi revisará tu solicitud y te indicará cómo continuar con el pago. Después de confirmar el pago o anticipo acordado, habilitaremos tu formulario privado para los datos de producción.</p>
        <p className="text-sm text-[var(--muted-warm)]">Referencia: {result.data.reference}</p>
        {result.data.whatsappUrl && <a className="font-semibold underline" href={result.data.whatsappUrl}>Continuar por WhatsApp</a>}
      </div>
    );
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
    <form hidden={editing} noValidate onSubmit={handleSubmit(onSubmit)} className="request-form flex flex-col gap-7">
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
            <Input id="request-contact" {...register("contactValue")} type={isEmail ? "email" : "tel"} inputMode={isEmail ? "email" : "tel"} autoComplete={isEmail ? "email" : "tel"} placeholder={isEmail ? "nombre@correo.com" : "+57 300 123 4567"} maxLength={160} aria-invalid={Boolean(errors.contactValue)} aria-describedby={errors.contactValue ? "request-contact-error" : "request-contact-help"} />
            <FieldDescription id="request-contact-help">{isEmail ? "Te escribiremos a este correo." : "Incluye el código de país, por ejemplo +57 para Colombia."}</FieldDescription>
            <FieldError id="request-contact-error" errors={[errors.contactValue]} />
          </Field>
        </FieldGroup>
      </FieldSet>
      <FieldSet className="border-t border-border pt-6">
        <FieldLegend>Sobre tu evento</FieldLegend>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="request-event">Tipo de evento</FieldLabel>
            <select id="request-event" aria-label="Tipo de evento" className="onboarding-native-select min-h-11 w-full rounded-lg border border-input px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" {...register("eventType")}><option value="boda">Boda</option><option value="xv">15 años</option><option value="cumpleanos">Cumpleaños</option><option value="otro">Otro</option></select>
          </Field>
          <Field data-invalid={Boolean(errors.eventDate)}>
            <FieldLabel htmlFor="request-date">Fecha aproximada (opcional)</FieldLabel>
            <input type="hidden" {...register("eventDate")} />
            <Controller control={control} name="eventDate" render={({ field }) => <LocalizedDateInput id="request-date" value={field.value ?? ""} onChange={field.onChange} onBlur={field.onBlur} invalid={Boolean(errors.eventDate)} />} />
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
        <label htmlFor="request-consent" className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-6"><input id="request-consent" type="checkbox" className="mt-1 size-5 shrink-0 accent-foreground" {...register("consent")} aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "request-consent-error" : undefined} />Acepto que Novi me contacte sobre esta solicitud.</label>
        <FieldError id="request-consent-error" errors={[errors.consent]} />
      </Field>
      <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      {quote && <section aria-label="Resumen de tu solicitud" className="flex flex-col gap-4 border-t border-border pt-6">
        <h2 className="text-xl font-medium">Revisa tu solicitud</h2>
        <p>{quote.design.name} · {quote.variant.name}</p>
        <p className="text-sm text-muted-foreground">{quote.addons.some((addon) => addon.id === "novi-rsvp") ? "RSVP Novi sustituye la confirmación por WhatsApp." : "Confirmación por WhatsApp incluida."}</p>
        <dl className="flex flex-col gap-2 text-sm" aria-live="polite">
          <div className="flex justify-between gap-3"><dt>Evento</dt><dd>{{ boda: "Boda", xv: "15 años", cumpleanos: "Cumpleaños", otro: "Otro" }[values.eventType ?? "boda"]}</dd></div>
          <div className="flex justify-between gap-3"><dt>Fecha</dt><dd>{values.eventDate ? values.eventDate.split("-").reverse().join("/") : "Por confirmar"}</dd></div>
        </dl>
        <InvitationPriceSummary addons={addons} quote={quote} />
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => setEditing(true)}>Volver a configurar</Button>
      </section>}
      {result?.success === false && <p role="alert">{result.error}</p>}
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-6 text-muted-foreground">Revisaremos tu solicitud y te contactaremos. No tienes que pagar ahora.</p>
        <Button type="submit" disabled={isSubmitting} className="w-full">{isSubmitting ? "Enviando…" : priceChanged ? "Aceptar nuevo total y enviar solicitud" : "Enviar solicitud"}</Button>
      </div>
    </form>
    </>
  );
}
