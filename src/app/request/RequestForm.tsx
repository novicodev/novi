"use client";

import type { CommercialAddonId } from "@/lib/commercial/addons";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
}: {
  selectedAddons?: readonly CommercialAddonId[];
  selectedDesign?: SelectedDesign;
  selectedEventType?: FormValues["eventType"];
}) {
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitServiceRequest>> | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: {
      requestedAddons: [...selectedAddons],
      contactChannel: "whatsapp",
      eventType: selectedEventType ?? "boda",
      familySlug: selectedDesign?.familySlug,
      variantSlug: selectedDesign?.variantSlug,
    },
  });
  const selectedFamily = selectedDesign ? getPortfolioFamily(selectedDesign.familySlug) : undefined;
  const selectedVariant = selectedFamily?.variants.find(({ slug }) => slug === selectedDesign?.variantSlug);
  const messageMaxLength = selectedFamily && selectedVariant
    ? 500 - `Diseño elegido: ${selectedFamily.name} · ${selectedVariant.name}\n\n`.length
    : 500;

  async function onSubmit(values: FormValues) {
    const key = idempotencyKey || `${globalThis.crypto.randomUUID()}${globalThis.crypto.randomUUID()}`;
    setIdempotencyKey(key);
    const input = { ...values, eventDate: values.eventDate || undefined, honeypot: values.website ?? "", idempotencyKey: key };
    setResult(await submitServiceRequest(input));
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
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <input type="hidden" {...register("familySlug")} />
      <input type="hidden" {...register("variantSlug")} />
      <label className="flex flex-col gap-2">Tu nombre<input {...register("contactName", { required: true })} autoComplete="name" /></label>
      <label className="flex flex-col gap-2">Canal de contacto<select aria-label="Canal de contacto" {...register("contactChannel")}><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
      <label className="flex flex-col gap-2">WhatsApp o email<input {...register("contactValue", { required: true })} /></label>
      <label className="flex flex-col gap-2">Tipo de evento<select aria-label="Tipo de evento" {...register("eventType")}><option value="boda">Boda</option><option value="xv">15 años</option><option value="cumpleanos">Cumpleaños</option><option value="otro">Otro</option></select></label>
      <label className="flex flex-col gap-2">Fecha aproximada<input type="date" {...register("eventDate")} /></label>
      <label className="flex flex-col gap-2">¿Hay algo que debamos saber sobre tu invitación?<textarea placeholder="Colores, ideas, detalles especiales o cualquier cosa que quieras contarnos." {...register("message")} maxLength={messageMaxLength} rows={4} /></label>
      <label className="flex items-start gap-3"><input type="checkbox" {...register("consent", { required: true })} />Acepto que Novi me contacte sobre esta solicitud.</label>
      <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      {(errors.contactName || errors.contactValue || errors.consent) && <p role="alert">Revisa los campos obligatorios.</p>}
      {result?.success === false && <p role="alert">{result.error}</p>}
      <p>No tienes que pagar todavía. Novi revisará tu solicitud y te indicará cómo continuar con el pago.</p>
      <button type="submit" disabled={isSubmitting} className="rounded-full bg-[var(--ink)] px-8 py-3 font-semibold uppercase tracking-[0.18em] text-[var(--ivory)] disabled:opacity-60">{isSubmitting ? "Guardando…" : "Enviar solicitud"}</button>
    </form>
  );
}
