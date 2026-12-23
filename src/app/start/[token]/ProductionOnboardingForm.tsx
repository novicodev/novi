"use client";

import { useRef, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { fitUpload } from "@/lib/storage/fit-upload";
import { prepareAssetUpload, completeAssetUpload, recoverAssetRequest, type AssetUploadAttempt } from "@/lib/storage/project-asset-upload-attempt";
import { SectionScreen } from "@/app/request/wizard/SectionScreen";
import { OnboardingActionBar, StepHeader } from "@/components/onboarding/onboarding-primitives";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { completeProjectOnboarding, deleteProjectOnboardingAsset, saveProjectOnboardingCheckpoint, uploadProjectOnboardingAsset } from "@/lib/actions/project-onboarding";
import { productionDefinition, productionSteps, validateProductionAnswers } from "@/lib/onboarding/production";
import { visibleFields } from "@/lib/onboarding/graph";
import { migrateLegacyOnboardingAnswers } from "@/lib/onboarding/correction";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { hasCapability } from "@/lib/onboarding/capabilities";
import { COMMERCIAL_ENTITLEMENT_LABELS, type CommercialEntitlementId } from "@/lib/commercial/entitlements";
import type { AnswersTree, EventType } from "@/lib/onboarding/types";


type Asset = { recovery_state?: string; status?: string; id: string; filename: string; asset_intent?: string | null; purpose?: string | null; display_order?: number | null };
export type ProductionInitial = {
  access: { revision: number; current_step?: string | null };
  event: { type?: string; form_answers?: Record<string, unknown> };
  assets?: Asset[];
  catalogDesignId?: string | null;
  capabilities?: string[];
  entitlements?: CommercialEntitlementId[];
};

export function ProductionOnboardingForm({ token, initial, localPreview = false }: { token: string; initial: ProductionInitial; localPreview?: boolean }) {
  const router = useRouter();
  const uploadAttempt = useRef<AssetUploadAttempt>(null);
  const preview = process.env.NODE_ENV === "development" && localPreview;
  const saveCheckpoint = saveProjectOnboardingCheckpoint;
  const complete = completeProjectOnboarding;
  const uploadAsset = uploadProjectOnboardingAsset;
  const deleteAsset = deleteProjectOnboardingAsset;
  const eventType = (initial.event.form_answers?.type ?? initial.event.type ?? "otro") as EventType;
  const steps = eventType === "first-communion" ? productionSteps.filter((id) => id !== "assets") : productionSteps;
  const capabilities = useMemo(() => initial.capabilities ?? [], [initial.capabilities]);
  const definition = useMemo(() => productionDefinition(eventType, capabilities, initial.catalogDesignId), [eventType, capabilities, initial.catalogDesignId]);
  const [answers, setAnswers] = useState<AnswersTree>(() => migrateLegacyOnboardingAnswers(eventType, { ...(eventType === "first-communion" ? { celebrationMoments: "both" } : {}), ...initial.event.form_answers }));
  const [revision, setRevision] = useState(initial.access.revision);
  const [index, setIndex] = useState(() => Math.max(0, steps.indexOf(initial.access.current_step ?? "")));
  const [assets, setAssets] = useState(initial.assets ?? []);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const [file, setFile] = useState<File | null>(null);
  const [alt, setAlt] = useState("");
  const [consent, setConsent] = useState(false);
  const [intent, setIntent] = useState<"hero" | "gallery">("hero");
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
      <StepHeader title={<h2>Fotos para tu invitación</h2>} description="Sube las fotos que compartirás con tus invitados. Si no las tienes aún, puedes enviarlas después." />
      <FieldGroup>
        {gallery ? <Field><FieldLabel htmlFor="photo-role">Foto</FieldLabel><select id="photo-role" className="onboarding-native-select min-h-11 rounded-lg border px-3" value={intent} onChange={(event) => setIntent(event.target.value as "hero" | "gallery")}><option value="hero">Foto principal</option><option value="gallery">Foto de galería</option></select></Field> : <p className="text-sm font-medium">Foto principal</p>}
        <Field><FieldLabel htmlFor="production-photo" className="onboarding-upload-dropzone flex min-h-24 cursor-pointer items-center justify-center rounded-xl px-4 text-center">{file?.name ?? "Selecciona una imagen"}</FieldLabel><Input key={file ? "selected" : "empty"} id="production-photo" type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><p className="text-xs text-muted-foreground">Hasta 5 fotos. Si una pesa mucho, la ajustamos al subirla.</p></Field>
        {file && <><Field><FieldLabel htmlFor="photo-description">Describe brevemente la foto</FieldLabel><Input id="photo-description" value={alt} maxLength={300} onChange={(event) => setAlt(event.target.value)} /></Field><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-4" />Autorizo su uso en la invitación.</label></>}
      </FieldGroup>
      <Button type="button" variant="outline" disabled={pending || !file || !alt.trim() || !consent} onClick={() => startTransition(async () => {
        if (!file) return;
        const data = new FormData();
        data.set("token", token); data.set("file", file); data.set("purpose", "invitation"); data.set("usageConsent", "true"); data.set("assetIntent", intent); data.set("approvedAlt", alt);
        if (intent === "gallery") data.set("displayOrder", String(Math.max(-1, ...assets.filter((asset) => asset.asset_intent === "gallery").map((asset) => asset.display_order ?? -1)) + 1));
        const sizeError = await fitUpload(data, "file");
        if (sizeError) { setMessage(sizeError); return; }
        uploadAttempt.current = await prepareAssetUpload(data, uploadAttempt.current, "onboarding");
        const result = await recoverAssetRequest(() => uploadAsset(data));
        if (!result.success) {
          if (result.code === "OPERATION_DELETED") { completeAssetUpload(uploadAttempt.current); uploadAttempt.current = null; }
          setMessage(result.error); return;
        }
        completeAssetUpload(uploadAttempt.current);
        uploadAttempt.current = null;
        setAssets([...assets.filter((asset) => asset.id !== result.data.id), { ...result.data, asset_intent: intent, display_order: intent === "gallery" ? Number(data.get("displayOrder")) : null }]);
        setFile(null); setAlt(""); setConsent(false); setMessage("Foto guardada.");
      })}>{pending ? "Subiendo…" : "Subir foto"}</Button>
      {file && <Button type="button" variant="ghost" disabled={pending} onClick={() => { setFile(null); setAlt(""); setConsent(false); }}>Descartar selección</Button>}
      <ul className="flex flex-col gap-2">{assets.map((asset) => <li key={asset.id} className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm"><span className="min-w-0 break-words">{asset.filename}{asset.recovery_state ? " · Operación pendiente: pulsa Eliminar para resolverla y vuelve a subir el archivo" : ""}{asset.status === "pending" ? " · Carga pendiente: elimina el archivo y vuelve a subirlo" : ""} · {asset.asset_intent === "hero" ? "Principal" : asset.asset_intent === "gallery" ? "Galería" : "Archivo existente"}</span><Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => startTransition(async () => { const result = await recoverAssetRequest(() => deleteAsset({ token, assetId: asset.id })); if (result.success) setAssets(assets.filter((candidate) => candidate.id !== asset.id)); else setMessage(result.error); })}>Eliminar</Button></li>)}</ul>
      <OnboardingActionBar onBack={() => setIndex(index - 1)} backDisabled={pending} nextDisabled={pending || Boolean(file)} nextLabel="Continuar" onNext={() => startTransition(async () => {
        const result = await saveCheckpoint({ token, expectedRevision: revision, currentStep: "revisar" });
        if (!result.success) { setMessage(result.error); return; }
        setRevision(result.data.revision); setIndex(index + 1); setMessage("");
      })} />
    </section>}
    {step === "revisar" && <section className="novi-onboarding-stage flex flex-col gap-6" data-testid="private-review-screen">
      <StepHeader title={<h2>Revisa tu información</h2>} description="Confirma los detalles antes de finalizar." />
      {Boolean(initial.entitlements?.length) && <p className="text-sm">Servicios incluidos: {initial.entitlements?.map((entitlement) => COMMERCIAL_ENTITLEMENT_LABELS[entitlement]).join(" · ")}</p>}
      {definition.sections.map((section, sectionIndex) => <article key={section.id} className="rounded-xl border border-border bg-card p-4"><div className="flex justify-between gap-3"><h3 className="font-medium">{section.label}</h3><Button type="button" variant="ghost" size="sm" onClick={() => setIndex(sectionIndex)}>Editar</Button></div><dl className="mt-3 text-sm">{visibleFields(section.fields, answers).filter((field) => field.required || answers[field.id] !== undefined).map((field) => <div key={field.id} className="onboarding-review-row grid gap-1 py-2 sm:grid-cols-2 sm:gap-4"><dt className="text-muted-foreground">{field.label}</dt><dd className="break-words font-medium">{answers[field.id] === undefined ? (field.required ? "Falta completar" : "No indicado") : typeof answers[field.id] === "boolean" ? (answers[field.id] ? "Sí" : "No") : field.options?.find((option) => option.value === answers[field.id])?.label ?? (field.control === "date" ? String(answers[field.id]).split("-").reverse().join("/") : String(answers[field.id]))}</dd></div>)}</dl></article>)}
      {steps.includes("assets") && <article className="rounded-xl border border-border bg-card p-4"><h3 className="font-medium">Fotos</h3><ul className="mt-3 text-sm">{assets.map((asset) => <li key={asset.id} className="break-words">{asset.filename}</li>)}</ul>{!assets.length && <p className="mt-2 text-sm text-muted-foreground">Sin fotos aún. Podrás enviarlas después.</p>}<Button type="button" variant="ghost" size="sm" onClick={() => setIndex(3)}>Editar fotos</Button></article>}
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
