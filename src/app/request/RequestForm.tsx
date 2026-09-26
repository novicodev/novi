"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { submitServiceRequest } from "@/lib/actions/service-requests";

type FormValues = {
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

type FamilyOption = {
  slug: string;
  name: string;
  variants: { slug: string; name: string }[];
};

type SelectedDesign = {
  familySlug: string;
  variantSlug: string;
};

export function RequestForm({
  families = [],
  selectedDesign,
  selectedEventType,
}: {
  families?: readonly FamilyOption[];
  selectedDesign?: SelectedDesign;
  selectedEventType?: FormValues["eventType"];
}) {
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof submitServiceRequest>> | null>(null);
  const { control, register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    defaultValues: {
      contactChannel: "whatsapp",
      eventType: selectedEventType ?? "boda",
      familySlug: selectedDesign?.familySlug,
      variantSlug: selectedDesign?.variantSlug,
    },
  });
  const familySlug = useWatch({ control, name: "familySlug" });
  const variantSlug = useWatch({ control, name: "variantSlug" });
  const selectedFamily = families.find(({ slug }) => slug === familySlug);
  const selectedVariant = selectedFamily?.variants.find(({ slug }) => slug === variantSlug);
  const messageMaxLength = selectedFamily && selectedVariant
    ? 500 - `Diseño elegido: ${selectedFamily.name} · ${selectedVariant.name}\n\n`.length
    : 500;

  async function onSubmit(values: FormValues) {
    const key = idempotencyKey || globalThis.crypto.randomUUID();
    setIdempotencyKey(key);
    setResult(await submitServiceRequest({
      ...values,
      honeypot: values.website ?? "",
      idempotencyKey: key,
    }));
  }

  if (result?.success) {
    return (
      <div role="status" className="flex flex-col gap-6 border-t border-[var(--line)] pt-8">
        <h2 className="text-2xl font-medium">Recibimos tu solicitud</h2>
        <p>Gracias. El equipo de Novi la revisará y se pondrá en contacto contigo.</p>
        <p className="text-sm text-[var(--muted-warm)]">Referencia: {result.data.reference}</p>
        {result.data.whatsappUrl && <a className="font-semibold underline" href={result.data.whatsappUrl}>Continuar por WhatsApp</a>}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <div className="border-l-2 border-[var(--ink)] pl-4" data-testid="selected-portfolio-design">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted-warm)]">Diseño de referencia (opcional)</p>
        {selectedFamily && selectedVariant && (
          <p className="mt-1 text-lg font-medium">{selectedFamily.name} · {selectedVariant.name}</p>
        )}
        <label className="mt-3 flex flex-col gap-2 text-sm">
          Familia
          <select
            aria-label="Familia del diseño"
            {...register("familySlug", {
              onChange: (event) => {
                const nextFamily = families.find(({ slug }) => slug === event.target.value);
                setValue("variantSlug", nextFamily?.variants[0]?.slug, { shouldDirty: true, shouldValidate: true });
              },
            })}
          >
            <option value="">Sin diseño elegido</option>
            {families.map((family) => <option key={family.slug} value={family.slug}>{family.name}</option>)}
          </select>
        </label>
        {selectedFamily && (
          <label className="mt-3 flex flex-col gap-2 text-sm">
            Variante
            <select aria-label="Variante del diseño" {...register("variantSlug")}>
              {selectedFamily.variants.map((variant) => (
                <option key={variant.slug} value={variant.slug}>{variant.name}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <label className="flex flex-col gap-2">Tu nombre<input {...register("contactName", { required: true })} autoComplete="name" /></label>
      <label className="flex flex-col gap-2">Canal de contacto<select {...register("contactChannel")}><option value="whatsapp">WhatsApp</option><option value="email">Email</option></select></label>
      <label className="flex flex-col gap-2">WhatsApp o email<input {...register("contactValue", { required: true })} /></label>
      <label className="flex flex-col gap-2">Tipo de evento<select {...register("eventType")}><option value="boda">Boda</option><option value="xv">15 años</option><option value="cumpleanos">Cumpleaños</option><option value="otro">Otro</option></select></label>
      <label className="flex flex-col gap-2">Fecha aproximada<input type="date" {...register("eventDate")} /></label>
      <label className="flex flex-col gap-2">Cuéntanos un poco<textarea {...register("message")} maxLength={messageMaxLength} rows={4} /></label>
      <label className="flex items-start gap-3"><input type="checkbox" {...register("consent", { required: true })} />Acepto que Novi me contacte sobre esta solicitud.</label>
      <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      {(errors.contactName || errors.contactValue || errors.consent) && <p role="alert">Revisa los campos obligatorios.</p>}
      {result?.success === false && <p role="alert">{result.error}</p>}
      <button type="submit" disabled={isSubmitting} className="rounded-full bg-[var(--ink)] px-8 py-3 font-semibold uppercase tracking-[0.18em] text-[var(--ivory)] disabled:opacity-60">{isSubmitting ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}
