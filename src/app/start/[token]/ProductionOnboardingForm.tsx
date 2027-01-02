"use client";

import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SendingNotice } from "./SendingNotice";
import { PhotosStep, PhotoThumbnail, type PhotoAsset } from "./PhotosStep";
import { WizardProgress, WizardSteps } from "./WizardProgress";
import { SectionScreen } from "@/app/request/wizard/SectionScreen";
import { CoverLayout, DesignCover } from "@/components/onboarding/FormShell";
import { OnboardingActionBar, OnboardingTitle } from "@/components/onboarding/onboarding-primitives";
import { completeProjectOnboarding, saveProjectOnboardingCheckpoint } from "@/lib/actions/project-onboarding";
import { readableAnswer } from "@/lib/onboarding/answer-summary";
import { productionDefinition, productionSteps, validateProductionAnswers } from "@/lib/onboarding/production";
import { readDrafts, writeDrafts } from "@/lib/onboarding/section-draft";
import { visibleFields } from "@/lib/onboarding/graph";
import { phrasesInOrder } from "@/lib/onboarding/storyFigures";
import { migrateLegacyOnboardingAnswers } from "@/lib/onboarding/correction";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { hasCapability } from "@/lib/onboarding/capabilities";
import { COMMERCIAL_ENTITLEMENT_LABELS, type CommercialEntitlementId } from "@/lib/commercial/entitlements";
import type { AnswersTree, EventType } from "@/lib/onboarding/types";

export type ProductionInitial = {
  access: { id?: string; revision: number; current_step?: string | null };
  event: { type?: string; form_answers?: Record<string, unknown> };
  assets?: PhotoAsset[];
  catalogDesignId?: string | null;
  capabilities?: string[];
  entitlements?: CommercialEntitlementId[];
};

const OFFLINE = "Se cortó la conexión. Lo que escribiste sigue aquí: intenta de nuevo.";
const noSubscription = () => () => {};

export function ProductionOnboardingForm({ token, initial, localPreview = false, terms = false }: { token: string; initial: ProductionInitial; localPreview?: boolean; terms?: boolean }) {
  const router = useRouter();
  const preview = process.env.NODE_ENV === "development" && localPreview;
  const eventType = (initial.event.form_answers?.type ?? initial.event.type ?? "otro") as EventType;
  const capabilities = useMemo(() => initial.capabilities ?? [], [initial.capabilities]);
  const definition = useMemo(() => productionDefinition(eventType, capabilities, initial.catalogDesignId), [eventType, capabilities, initial.catalogDesignId]);
  const steps = productionSteps(eventType, definition).map((id) => ({ id, label: definition.sections.find((section) => section.id === id)?.label ?? (id === "assets" ? "Fotos" : "Revisión") }));
  const reviewIndex = steps.length - 1;
  const [answers, setAnswers] = useState<AnswersTree>(() => migrateLegacyOnboardingAnswers(eventType, { ...(eventType === "first-communion" ? { celebrationMoments: "both" } : {}), ...initial.event.form_answers }));
  const [revision, setRevision] = useState(initial.access.revision);
  const [index, setIndex] = useState(() => Math.max(0, steps.findIndex((step) => step.id === initial.access.current_step)));
  /** Opened from the review: one save goes straight back to it. */
  const [editing, setEditing] = useState(false);
  const [focusField, setFocusField] = useState<string>();
  const [assets, setAssets] = useState(() => (initial.assets ?? []).filter((asset) => !asset.recovery_state));
  const [photosBusy, setPhotosBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const step = steps[index].id;
  const section = definition.sections.find((candidate) => candidate.id === step);
  const issues = validateProductionAnswers(eventType, capabilities, answers, initial.catalogDesignId);
  const design = initial.catalogDesignId ? getPortfolioFamily(initial.catalogDesignId) : undefined;
  const cover = design?.variants.find((variant) => variant.slug === design.primaryVariant);
  const gallery = hasCapability(capabilities, "gallery");

  // The device copy only exists in the browser, so it joins after hydration.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const draftId = initial.access.id ?? "local";
  const [firstRevision] = useState(revision);
  const recovered = useMemo(() => inBrowser ? Object.keys(readDrafts(draftId, firstRevision)) : [], [inBrowser, draftId, firstRevision]);
  const draft = inBrowser ? readDrafts(draftId, revision)[step] : undefined;
  function keepDraft(values: AnswersTree) {
    writeDrafts(draftId, revision, { ...readDrafts(draftId, revision), [step]: values });
  }
  /** Drafts of the other steps stay valid under the revision that this save produced. */
  function dropDraft(nextRevision = revision) {
    writeDrafts(draftId, nextRevision, Object.fromEntries(Object.entries(readDrafts(draftId, revision)).filter(([id]) => id !== step)));
  }

  function open(next: number, options: { editing?: boolean; focusField?: string } = {}) {
    setEditing(options.editing ?? false);
    setFocusField(options.focusField);
    setMessage("");
    setIndex(next);
    if (!options.focusField) window.scrollTo(0, 0);
  }
  const advance = () => open(editing ? reviewIndex : index + 1);
  const back = editing ? () => { dropDraft(); open(reviewIndex); } : index > 0 ? () => open(index - 1) : undefined;

  async function checkpoint(input: { sectionId?: string; answers?: AnswersTree }) {
    const currentStep = steps[editing ? reviewIndex : index + 1].id;
    try {
      const result = preview
        ? { success: true as const, data: { revision: revision + 1 } }
        : await saveProjectOnboardingCheckpoint({ token, expectedRevision: revision, currentStep, ...input });
      if (!result.success) { setMessage(result.error); return false; }
      dropDraft(result.data.revision);
      setRevision(result.data.revision);
      setMessage("");
      return true;
    } catch {
      setMessage(OFFLINE);
      return false;
    }
  }

  async function save(values: AnswersTree) {
    if (!await checkpoint({ sectionId: step, answers: values })) return false;
    setAnswers((previous) => {
      const updated = { ...previous };
      for (const field of section?.fields ?? []) delete updated[field.id];
      return { ...updated, ...values };
    });
    return true;
  }

  function finish() {
    startTransition(async () => {
      if (preview) { setMessage("Revisión completada en la vista local. No se enviaron datos al servidor."); return; }
      try {
        const result = await completeProjectOnboarding({ token, expectedRevision: revision });
        if (!result.success) { setMessage(result.error); return; }
        writeDrafts(draftId, revision, {});
        router.refresh();
      } catch { setMessage(OFFLINE); }
    });
  }

  const status = message && <p role="status" aria-live="polite" className="onboarding-status rounded-xl px-4 py-3 text-base" data-tone={preview ? undefined : "error"}>{message}</p>;

  return <CoverLayout data-testid="private-wizard" cover={
    <DesignCover data-testid="selected-catalog-design" design={{ name: design?.name ?? initial.catalogDesignId ?? "Por confirmar con Novi", thumbnail: cover?.thumbnail }}>
      <WizardSteps steps={steps} index={index} />
    </DesignCover>
  }>
    <div className="flex flex-col gap-8">
      <WizardProgress steps={steps} index={index} />
      {section && <SectionScreen key={`${step}:${recovered.includes(step)}`} definition={definition} sectionId={step} eventType={eventType} capabilities={capabilities} initialAnswers={answers} initialCustomer={{ name: "", email: "", phone: "" }}
        draft={draft} draftRecovered={recovered.includes(step) && Boolean(draft)} onDraft={keepDraft} focusField={focusField}
        onCommit={save} onCustomer={() => {}} onNext={advance} onBack={back} nextLabel={editing ? "Guardar cambios" : undefined} backLabel={editing ? "Cancelar" : undefined} compactChoices />}
      {step === "assets" && <section className="flex flex-col gap-8" data-testid="production-assets">
        <PhotosStep token={token} assets={assets} onAssets={setAssets} gallery={gallery} busy={pending || photosBusy} onBusy={setPhotosBusy} />
        <OnboardingActionBar onBack={editing ? undefined : back} backDisabled={pending || photosBusy} nextDisabled={pending || photosBusy} nextLabel={editing ? "Volver a la revisión" : "Continuar"} onNext={editing ? advance : () => startTransition(async () => { if (await checkpoint({})) advance(); })} />
      </section>}
      {step === "revisar" && <section className="flex flex-col gap-8" data-testid="private-review-screen">
        <OnboardingTitle lead="Revisa" accent="todo" description="Puedes corregir cualquier parte antes de enviarla." />
        {(issues.length > 0 || !initial.catalogDesignId) && <div role="alert" className="onboarding-status rounded-xl px-4 py-3 text-base" data-tone="error"><h2 className="font-semibold">Falta completar</h2><ul className="mt-1 flex flex-col">{issues.map((issue) => <li key={issue.path}><button type="button" className="min-h-11 text-left underline underline-offset-4" onClick={() => open(steps.findIndex((candidate) => candidate.id === issue.sectionId), { editing: true, focusField: issue.path })}>{issue.label}</button></li>)}{!initial.catalogDesignId && <li className="py-2">Novi debe confirmar el diseño seleccionado.</li>}</ul></div>}
        {definition.sections.map((section, sectionIndex) => <article key={section.id} className="onboarding-review">
          <header><h2 className="onboarding-form-section-title">{section.label}</h2><button type="button" className="onboarding-link" onClick={() => open(sectionIndex, { editing: true })}>Editar<span className="sr-only"> {section.label.toLocaleLowerCase("es-CO")}</span></button></header>
          <dl>{phrasesInOrder(visibleFields(section.fields, answers), answers).filter((field) => field.required || answers[field.id] !== undefined).map((field) => <div key={field.id} className="onboarding-review-row"><dt>{field.label.replace(" (opcional)", "")}</dt><dd>{answers[field.id] === undefined ? "Falta completar" : readableAnswer(field, answers[field.id])}</dd></div>)}</dl>
          {!section.fields.some((field) => field.required || answers[field.id] !== undefined) && <p className="text-muted-foreground">Sin datos por ahora.</p>}
        </article>)}
        {steps.some((candidate) => candidate.id === "assets") && <article className="onboarding-review">
          <header><h2 className="onboarding-form-section-title">Fotos</h2><button type="button" className="onboarding-link" onClick={() => open(reviewIndex - 1, { editing: true })}>Editar<span className="sr-only"> fotos</span></button></header>
          {assets.length ? <ul className="flex flex-wrap gap-3">{assets.map((asset) => <li key={asset.id}><PhotoThumbnail asset={asset} className="size-20" /></li>)}</ul> : <p className="text-muted-foreground">Sin fotos aún. Podrás enviarlas después.</p>}
        </article>}
        {Boolean(initial.entitlements?.length) && <article className="onboarding-review"><header><h2 className="onboarding-form-section-title">Servicios incluidos</h2></header><p>{initial.entitlements?.map((entitlement) => COMMERCIAL_ENTITLEMENT_LABELS[entitlement]).join(" · ")}</p></article>}
        {terms && <SendingNotice action="Enviar a Novi" />}
        <OnboardingActionBar onBack={back} backDisabled={pending} nextDisabled={pending || issues.length > 0 || !initial.catalogDesignId} nextLabel={pending ? "Enviando…" : "Enviar a Novi"} nextTestId="complete-onboarding" onNext={finish} />
      </section>}
      {status}
      <p className="text-sm text-muted-foreground">{preview ? "Vista local: las respuestas se conservan en esta sesión." : "Guardamos cada parte al continuar. Lo que dejes a medias queda en este dispositivo."}</p>
    </div>
  </CoverLayout>;
}
