"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PhotosStep, PhotoThumbnail, type PhotoAsset } from "./PhotosStep";
import { SectionScreen } from "@/app/request/wizard/SectionScreen";
import { OnboardingActionBar, StepHeader } from "@/components/onboarding/onboarding-primitives";
import { Button } from "@/components/ui/button";
import { completeProjectOnboarding, saveProjectOnboardingCheckpoint } from "@/lib/actions/project-onboarding";
import { productionDefinition, productionSteps, validateProductionAnswers } from "@/lib/onboarding/production";
import { visibleFields } from "@/lib/onboarding/graph";
import { migrateLegacyOnboardingAnswers } from "@/lib/onboarding/correction";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { hasCapability } from "@/lib/onboarding/capabilities";
import { COMMERCIAL_ENTITLEMENT_LABELS, type CommercialEntitlementId } from "@/lib/commercial/entitlements";
import type { AnswersTree, EventType } from "@/lib/onboarding/types";


export type ProductionInitial = {
  access: { revision: number; current_step?: string | null };
  event: { type?: string; form_answers?: Record<string, unknown> };
  assets?: PhotoAsset[];
  catalogDesignId?: string | null;
  capabilities?: string[];
  entitlements?: CommercialEntitlementId[];
};

export function ProductionOnboardingForm({ token, initial, localPreview = false }: { token: string; initial: ProductionInitial; localPreview?: boolean }) {
  const router = useRouter();
  const preview = process.env.NODE_ENV === "development" && localPreview;
  const saveCheckpoint = saveProjectOnboardingCheckpoint;
  const complete = completeProjectOnboarding;
  const eventType = (initial.event.form_answers?.type ?? initial.event.type ?? "otro") as EventType;
  const steps = eventType === "first-communion" ? productionSteps.filter((id) => id !== "assets") : productionSteps;
  const capabilities = useMemo(() => initial.capabilities ?? [], [initial.capabilities]);
  const definition = useMemo(() => productionDefinition(eventType, capabilities, initial.catalogDesignId), [eventType, capabilities, initial.catalogDesignId]);
  const [answers, setAnswers] = useState<AnswersTree>(() => migrateLegacyOnboardingAnswers(eventType, { ...(eventType === "first-communion" ? { celebrationMoments: "both" } : {}), ...initial.event.form_answers }));
  const [revision, setRevision] = useState(initial.access.revision);
  const [index, setIndex] = useState(() => Math.max(0, steps.indexOf(initial.access.current_step ?? "")));
  const [assets, setAssets] = useState(() => (initial.assets ?? []).filter((asset) => !asset.recovery_state));
  const [photosBusy, setPhotosBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const step = steps[index];
  const issues = validateProductionAnswers(eventType, capabilities, answers, initial.catalogDesignId);
  const design = initial.catalogDesignId ? getPortfolioFamily(initial.catalogDesignId) : undefined;
  const label = definition.sections.find((section) => section.id === step)?.label ?? (step === "assets" ? "Fotos" : "Revisión");
  const gallery = hasCapability(capabilities, "gallery");

  async function save(values: AnswersTree) {
    const result = preview
      ? { success: true as const, data: { revision: revision + 1 } }
      : await saveCheckpoint({ token, expectedRevision: revision, sectionId: step, answers: values, currentStep: steps[index + 1] });
    if (!result.success) { setMessage(result.error); return false; }
    setAnswers((previous) => {
      const updated = { ...previous };
      for (const field of definition.sections.find((section) => section.id === step)?.fields ?? []) delete updated[field.id];
      return { ...updated, ...values };
    });
    setRevision(result.data.revision);
    setMessage("");
    return true;
  }

  return <div className="mt-6 flex flex-col gap-6" data-testid="private-wizard">
    <p className="rounded-xl border border-border bg-card p-4 text-sm" data-testid="selected-catalog-design">Diseño elegido: <span className="font-medium">{design?.name ?? initial.catalogDesignId ?? "Por confirmar con Novi"}</span></p>
    <nav aria-label="Progreso del formulario" className="flex flex-col gap-2">
      <div className="flex justify-between gap-4"><h1 className="font-medium">{label}</h1><span className="text-sm text-muted-foreground">{index + 1} de {steps.length}</span></div>
      <div className="flex gap-1.5" aria-hidden="true">{steps.map((id, position) => <span key={id} className={position <= index ? "h-1.5 flex-1 rounded-full bg-foreground" : "h-1.5 flex-1 rounded-full bg-border"} />)}</div>
      <p className="text-xs text-muted-foreground">{preview ? "Vista local: las respuestas se conservan en esta sesión." : "Tus respuestas se guardan al continuar."}</p>
    </nav>
    {index < 3 && <SectionScreen key={step} definition={definition} sectionId={step} eventType={eventType} capabilities={capabilities} initialAnswers={answers} initialCustomer={{ name: "", email: "", phone: "" }} onCommit={save} onCustomer={() => {}} onNext={() => setIndex(index + 1)} onBack={() => setIndex(Math.max(0, index - 1))} compactChoices className="novi-onboarding-stage" />}
    {step === "assets" && <section className="novi-onboarding-stage flex flex-col gap-6" data-testid="production-assets">
      <PhotosStep token={token} assets={assets} onAssets={setAssets} gallery={gallery} busy={pending || photosBusy} onBusy={setPhotosBusy} />
      <OnboardingActionBar onBack={() => setIndex(index - 1)} backDisabled={pending || photosBusy} nextDisabled={pending || photosBusy} nextLabel="Continuar" onNext={() => startTransition(async () => {
        const result = await saveCheckpoint({ token, expectedRevision: revision, currentStep: "revisar" });
        if (!result.success) { setMessage(result.error); return; }
        setRevision(result.data.revision); setIndex(index + 1); setMessage("");
      })} />
    </section>}
    {step === "revisar" && <section className="novi-onboarding-stage flex flex-col gap-6" data-testid="private-review-screen">
      <StepHeader title={<h2>Revisa tu información</h2>} description="Confirma los detalles antes de finalizar." />
      {Boolean(initial.entitlements?.length) && <p className="text-sm">Servicios incluidos: {initial.entitlements?.map((entitlement) => COMMERCIAL_ENTITLEMENT_LABELS[entitlement]).join(" · ")}</p>}
      {definition.sections.map((section, sectionIndex) => <article key={section.id} className="rounded-xl border border-border bg-card p-4"><div className="flex justify-between gap-3"><h3 className="font-medium">{section.label}</h3><Button type="button" variant="ghost" size="sm" onClick={() => setIndex(sectionIndex)}>Editar</Button></div><dl className="mt-3 text-sm">{visibleFields(section.fields, answers).filter((field) => field.required || answers[field.id] !== undefined).map((field) => <div key={field.id} className="onboarding-review-row grid gap-1 py-2 sm:grid-cols-2 sm:gap-4"><dt className="text-muted-foreground">{field.label}</dt><dd className="break-words font-medium">{answers[field.id] === undefined ? (field.required ? "Falta completar" : "No indicado") : typeof answers[field.id] === "boolean" ? (answers[field.id] ? "Sí" : "No") : field.options?.find((option) => option.value === answers[field.id])?.label ?? (field.control === "date" ? String(answers[field.id]).split("-").reverse().join("/") : String(answers[field.id]))}</dd></div>)}</dl></article>)}
      {steps.includes("assets") && <article className="rounded-xl border border-border bg-card p-4"><h3 className="font-medium">Fotos</h3><ul className="mt-3 flex flex-wrap gap-3">{assets.map((asset) => <li key={asset.id}><PhotoThumbnail asset={asset} className="size-20" /></li>)}</ul>{!assets.length && <p className="mt-2 text-sm text-muted-foreground">Sin fotos aún. Podrás enviarlas después.</p>}<Button type="button" variant="ghost" size="sm" onClick={() => setIndex(3)}>Editar fotos</Button></article>}
      {(issues.length > 0 || !initial.catalogDesignId) && <div role="alert" className="text-sm"><h3 className="font-medium">Falta completar</h3><ul>{issues.map((issue) => <li key={issue.path}>{definition.sections.flatMap((section) => section.fields).find((field) => field.id === issue.path)?.label}: {issue.message}</li>)}{!initial.catalogDesignId && <li>Novi debe confirmar el diseño seleccionado.</li>}</ul></div>}
      <OnboardingActionBar onBack={() => setIndex(index - 1)} backDisabled={pending} nextDisabled={pending || issues.length > 0 || !initial.catalogDesignId} nextLabel="Finalizar" nextTestId="complete-onboarding" onNext={() => startTransition(async () => {
        if (preview) { setMessage("Revisión completada en la vista local. No se enviaron datos al servidor."); return; }
        const result = await complete({ token, expectedRevision: revision });
        if (result.success) router.refresh(); else setMessage(result.error);
      })} />
    </section>}
    {message && <p role="status" aria-live="polite" className="text-sm">{message}</p>}
  </div>;
}
