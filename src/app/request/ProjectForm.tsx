"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { createProjectDraft, type CreateProjectDraftResult } from "@/lib/actions/events";
import { createClient } from "@/lib/supabase/client";
import { getTemplate } from "@/templates/registry";
import { applyConfigEdit, CreateProjectDraftSchema } from "@/lib/validation/project";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * Public sales form (sprint1-sales-machine — WU-5): package select → templates
 * limited to package_templates → structured celebration fields + a minimal
 * InvitationConfig builder bootstrapped from the chosen template's defaultConfig
 * and edited with the editor `updateSection` semantics (applyConfigEdit). On
 * submit the payload goes to the createProjectDraft Server Action, which runs
 * the private-first safeguards and the local-stack guard.
 */

type PackageRow = { id: string; name: string; price: number | null };
type TemplateRow = { id: string; name: string; definition_ref: string };

type FormValues = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  packageId: string;
  templateId: string;
  eventType: "boda" | "xv" | "cumpleanos" | "otro";
  celebrant: string;
  eventDate: string;
  eventTime: string;
  location: string;
  website: string; // honeypot
};

export function ProjectForm() {
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [config, setConfig] = useState<InvitationConfig | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [result, setResult] = useState<CreateProjectDraftResult | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  const { register, handleSubmit, watch, setValue, formState: { isSubmitting } } =
    useForm<FormValues>({ defaultValues: { eventType: "boda" } });
  const packageId = watch("packageId");
  const templateId = watch("templateId");

  useEffect(() => {
    createClient()
      .from("packages")
      .select("id, name, price")
      .order("name")
      .then(({ data }) => setPackages((data ?? []) as PackageRow[]));
  }, []);

  useEffect(() => {
    if (!packageId) {
      setTemplates([]);
      setConfig(null);
      setValue("templateId", "");
      return;
    }
    createClient()
      .from("package_templates")
      .select("template_id, templates(id, name, definition_ref)")
      .eq("package_id", packageId)
      .then(({ data }) => {
        const rows = (data ?? []) as Array<{ templates?: TemplateRow | TemplateRow[] | null }>;
        // PostgREST may embed the to-one template as an object or an array
        setTemplates(
          rows.flatMap((r) => {
            if (Array.isArray(r.templates)) return r.templates;
            return r.templates ? [r.templates] : [];
          }),
        );
        setConfig(null);
        setValue("templateId", "");
      });
  }, [packageId, setValue]);

  useEffect(() => {
    const row = templates.find((t) => t.id === templateId);
    const template = row ? getTemplate(row.definition_ref) : null;
    if (template) setConfig(structuredClone(template.defaultConfig));
  }, [templateId, templates]);

  function updateHero(partial: Partial<InvitationConfig["hero"]>) {
    setConfig((current) => (current ? applyConfigEdit(current, "hero", partial) : current));
  }

  async function onSubmit(values: FormValues) {
    const key = idempotencyKey || globalThis.crypto.randomUUID();
    setIdempotencyKey(key);
    const payload = {
      customer: {
        name: values.customerName,
        email: values.customerEmail,
        phone: values.customerPhone,
      },
      packageId: values.packageId,
      templateId: values.templateId,
      event: {
        type: values.eventType,
        celebrant: values.celebrant,
        date: values.eventDate,
        time: values.eventTime,
        location: values.location,
      },
      invitationConfig: config ?? {},
      honeypot: values.website ?? "",
      idempotencyKey: key,
    };
    const parsed = CreateProjectDraftSchema.safeParse(payload);
    if (!parsed.success) {
      setClientError("Revisa los campos del formulario.");
      return;
    }
    setClientError(null);
    setResult(await createProjectDraft(payload));
  }

  if (result?.success) {
    return (
      <div role="status" data-testid="draft-success" className="flex flex-col gap-4 border-t border-[var(--line)] pt-8">
        <h2 className="text-2xl font-medium">¡Proyecto creado!</h2>
        <p>Tu invitación quedó guardada como borrador. El equipo de Novi la revisará y te contactará.</p>
        <p className="text-sm text-[var(--muted-warm)]">
          URL pública (borrador): <span data-testid="draft-slug">/{result.data.slug}</span>
        </p>
        <a data-testid="draft-link" className="font-semibold underline" href={result.data.secureDraftLink}>
          Ver {result.data.secureDraftLink}
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <label className="flex flex-col gap-2">Tu nombre completo<input {...register("customerName", { required: true })} autoComplete="name" /></label>
      <label className="flex flex-col gap-2">Email<input type="email" {...register("customerEmail")} autoComplete="email" /></label>
      <label className="flex flex-col gap-2">Teléfono / WhatsApp<input {...register("customerPhone")} autoComplete="tel" /></label>
      <label className="flex flex-col gap-2">Paquete
        <select data-testid="package-select" {...register("packageId", { required: true })}>
          <option value="">Selecciona un paquete</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>{p.name}{p.price ? ` — $${p.price.toLocaleString("es-CO")}` : ""}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2">Plantilla
        <select data-testid="template-select" {...register("templateId", { required: true })} disabled={!packageId}>
          <option value="">{packageId ? "Selecciona una plantilla" : "Elige primero un paquete"}</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-2">Tipo de celebración
        <select {...register("eventType")}>
          <option value="boda">Boda</option>
          <option value="xv">15 años</option>
          <option value="cumpleanos">Cumpleaños</option>
          <option value="otro">Otro</option>
        </select>
      </label>
      <label className="flex flex-col gap-2">Celebrante<input {...register("celebrant")} placeholder="Nombre del o la protagonista" /></label>
      <label className="flex flex-col gap-2">Fecha del evento<input type="date" {...register("eventDate")} /></label>
      <label className="flex flex-col gap-2">Hora del evento<input type="time" {...register("eventTime")} /></label>
      <label className="flex flex-col gap-2">Lugar del evento<input {...register("location")} /></label>
      {config && (
        <fieldset className="flex flex-col gap-4 border-t border-[var(--line)] pt-6">
          <legend className="text-sm uppercase tracking-[0.28em] text-[var(--muted-warm)]">Personaliza tu invitación</legend>
          <label className="flex flex-col gap-2">Título principal<input value={config.hero.title} onChange={(e) => updateHero({ title: e.target.value })} maxLength={120} /></label>
          <label className="flex flex-col gap-2">Subtítulo<input value={config.hero.subtitle ?? ""} onChange={(e) => updateHero({ subtitle: e.target.value || null })} maxLength={200} /></label>
        </fieldset>
      )}
      <label className="absolute -left-[9999px]" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      {clientError && <p role="alert">{clientError}</p>}
      {result?.success === false && <p role="alert">{result.error}</p>}
      <button type="submit" disabled={isSubmitting} className="rounded-full bg-[var(--ink)] px-8 py-3 font-semibold uppercase tracking-[0.18em] text-[var(--ivory)] disabled:opacity-60">
        {isSubmitting ? "Creando…" : "Crear proyecto"}
      </button>
    </form>
  );
}