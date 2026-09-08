"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileImage, LoaderCircle, UploadCloud } from "lucide-react";
import {
  completeProjectOnboarding,
  deleteProjectOnboardingAsset,
  saveProjectOnboardingCheckpoint,
  uploadProjectOnboardingAsset,
} from "@/lib/actions/project-onboarding";
import { evaluateWizardRoute, routeSectionIds, wizardDefinition, wizardRouteSteps } from "@/lib/onboarding/wizard";
import { cn } from "@/lib/utils";
import { SectionScreen } from "@/app/request/wizard/SectionScreen";
import { BriefScreen } from "@/app/request/wizard/BriefScreen";
import { Button } from "@/components/ui/button";
import type { AnswersTree } from "@/lib/onboarding/types";
import { migrateLegacyOnboardingAnswers } from "@/lib/onboarding/correction";
import { evaluateXvReadiness } from "@/lib/onboarding/xvReadiness";
import { ProjectBriefDefinitionV3 } from "@/lib/project-brief/definition";

type InitialOnboarding = {
  access: { revision: number; current_step?: string | null; status: string };
  event: { type?: string; form_answers?: Record<string, unknown> };
  brief?: { content?: Record<string, unknown> } | null;
  assets?: Array<{ id: string; filename: string; mime_type?: string; byte_size?: number; storage_path?: string; purpose?: "invitation" | "reference" | null; usage_consent_at?: string | null }>;
  project?: { packages?: { capabilities?: string[] } | null };
  capabilities?: string[];
};

function statusTone(message: string): "neutral" | "success" | "error" {
  if (!message) return "neutral";
  if (["Guardado.", "Brief guardado.", "Archivo guardado.", "Archivo eliminado."].includes(message)) return "success";
  return "error";
}

function AutosaveStatus({ message }: { message: string }) {
  const tone = statusTone(message);
  if (!message) return <span className="min-h-4" aria-hidden="true" />;
  if (tone === "error") return <p role="alert" className="onboarding-status rounded-lg px-3 py-2 text-xs leading-5" data-tone={tone}>{message}</p>;
  return <p role="status" aria-live="polite" className="onboarding-status flex min-h-4 items-center gap-1.5 text-xs text-muted-foreground" data-tone={tone}><CheckCircle2 className="size-3.5 text-foreground" aria-hidden="true" />{message === "Guardado." || message === "Brief guardado." ? "Guardado hace un momento" : message}</p>;
}

export function ClientOnboardingForm({
  token,
  initial,
  capabilities: capabilitiesProp,
}: {
  token: string;
  initial: InitialOnboarding;
  fields?: unknown;
  capabilities?: string[];
}) {
  const router = useRouter();
  const capabilities = useMemo(
    () => capabilitiesProp ?? initial.capabilities ?? initial.project?.packages?.capabilities ?? [],
    [capabilitiesProp, initial],
  );

  const eventType = (initial.event.type as string) ?? "otro";
  const [revision, setRevision] = useState(initial.access.revision as number);
  const [answers, setAnswers] = useState<AnswersTree>(() => migrateLegacyOnboardingAnswers(eventType, (initial.event.form_answers as AnswersTree) ?? {}));
  const [briefAnswers, setBriefAnswers] = useState<Record<string, unknown>>(
    (initial.brief?.content as Record<string, unknown>) ?? {},
  );
  const [assets, setAssets] = useState(initial.assets ?? []);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const definition = useMemo(() => wizardDefinition(eventType, capabilities), [eventType, capabilities]);
  const answerFields = useMemo(
    () => new Map(definition.sections.flatMap((section) => section.fields.map((field) => [field.id, field] as const))),
    [definition],
  );
  const route = useMemo(() => evaluateWizardRoute(definition, answers), [definition, answers]);
  const readiness = useMemo(
    () => eventType === "xv" ? evaluateXvReadiness({ answers, brief: briefAnswers, capabilities }) : null,
    [answers, briefAnswers, capabilities, eventType],
  );
  const resolvedSectionIds = useMemo(() => routeSectionIds(definition, route), [definition, route]);
  const routeSteps = useMemo(() => wizardRouteSteps(resolvedSectionIds), [resolvedSectionIds]);
  // Private wizard: no "tipo" card; filter out "tipo" and empty "contact" (no fields) to avoid blank screen
  const privateSteps = useMemo(() => {
    const filtered = routeSteps.filter((id) => id !== "tipo");
    // If "contact" has no fields, hide it for private flow (customer already exists)
    const contactSection = definition.sections.find((s) => s.id === "contact");
    if (contactSection && contactSection.fields.length === 0) return filtered.filter((id) => id !== "contact");
    return filtered;
  }, [routeSteps, definition]);

  const initialIndex = useMemo(() => {
    const step = initial.access.current_step;
    if (step && privateSteps.includes(step)) return privateSteps.indexOf(step);
    return 0;
  }, [initial.access.current_step, privateSteps]);

  const [stepIndex, setStepIndex] = useState(initialIndex);
  const currentStep = privateSteps[Math.min(stepIndex, privateSteps.length - 1)] ?? privateSteps[0] ?? "revisar";
  const currentLabel = definition.sections.find((section) => section.id === currentStep)?.label
    ?? ({ brief: "Dirección creativa", assets: "Fotos y referencias", revisar: "Revisión" }[currentStep] ?? currentStep);

  function advance() {
    setStepIndex((i) => Math.min(i + 1, privateSteps.length - 1));
  }
  function back() {
    setStepIndex((i) => Math.max(i - 1, 0));
  }

  async function handleCommitSection(values: AnswersTree) {
    const section = definition.sections.find((candidate) => candidate.id === currentStep);
    if (!section) {
      setMessage("No pudimos identificar esta sección.");
      return false;
    }
    const merged = { ...answers };
    for (const field of section.fields) delete merged[field.id];
    Object.assign(merged, values);
    const nextRoute = evaluateWizardRoute(definition, merged);
    const nextRouteSteps = wizardRouteSteps(routeSectionIds(definition, nextRoute)).filter((id) => id !== "tipo");
    const contactSection = definition.sections.find((candidate) => candidate.id === "contact");
    const nextPrivateSteps = contactSection && contactSection.fields.length === 0
      ? nextRouteSteps.filter((id) => id !== "contact")
      : nextRouteSteps;
    const savedStepIndex = nextPrivateSteps.indexOf(currentStep);
    const resumeStep = nextPrivateSteps[Math.min(savedStepIndex + 1, nextPrivateSteps.length - 1)] ?? "revisar";
    const result = await saveProjectOnboardingCheckpoint({
      token,
      expectedRevision: revision,
      currentStep: resumeStep,
      sectionId: currentStep,
      answers: values,
    });
    if (!result.success) {
      setMessage(result.error);
      if (result.code === "REVISION_CONFLICT") setMessage("El formulario cambió; recarga la página.");
      return false;
    }
    setAnswers(merged);
    setRevision(result.data.revision);
    setMessage("Guardado.");
    return true;
  }

  async function handleCommitBrief(values: Record<string, unknown>) {
    // BriefScreen already validates V2; persist via checkpoint
    const result = await saveProjectOnboardingCheckpoint({
      token,
      expectedRevision: revision,
      currentStep: "assets",
      brief: values,
    });
    if (!result.success) {
      setMessage(result.error);
      if (result.code === "REVISION_CONFLICT") setMessage("El formulario cambió; recarga la página.");
      return false;
    }
    setBriefAnswers(values);
    setRevision(result.data.revision);
    setMessage("Brief guardado.");
    return true;
  }

  return (
    <div className="mt-6 flex flex-col gap-6 sm:mt-8 sm:gap-8" data-testid="private-wizard">
      <nav aria-label="Progreso del formulario" data-testid="wizard-milestones" className="flex flex-col gap-2.5 px-1">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-medium text-foreground">
            {currentLabel}
          </span>
          <span className="text-muted-foreground">
            {Math.min(stepIndex + 1, privateSteps.length)} de {privateSteps.length}
          </span>
        </div>
        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${privateSteps.length}, minmax(0, 1fr))` }} aria-hidden="true">
          {privateSteps.map((step, index) => (
            <span
              key={step}
              className={cn("h-1.5 rounded-full bg-border transition-colors duration-150", index <= stepIndex && "bg-foreground")}
            />
          ))}
        </div>
        <span className="min-h-4 text-xs text-muted-foreground">Los cambios se guardan al continuar.</span>
      </nav>

      {currentStep !== "brief" && currentStep !== "assets" && currentStep !== "revisar" ? (
        <SectionScreen
          sectionId={currentStep}
          contact={false}
          eventType={eventType as never}
          capabilities={capabilities}
          initialAnswers={answers}
          initialCustomer={{ name: "", email: "", phone: "" }}
          onCommit={handleCommitSection}
          onCustomer={() => {}}
          onNext={advance}
          onBack={back}
          className="novi-onboarding-stage"
        />
      ) : null}

      {currentStep === "brief" && (
        <BriefScreen
          initialAnswers={briefAnswers}
          eventType={eventType as never}
          onCommit={handleCommitBrief}
          onNext={advance}
          onBack={back}
          className="novi-onboarding-stage"
        />
      )}

      {currentStep === "assets" && (
        <section className="novi-onboarding-stage flex flex-col gap-6" data-testid="private-assets-screen">
          <header className="flex flex-col gap-2">
            <p className="text-sm font-medium text-muted-foreground">Este paso es opcional</p>
            <h2 className="text-2xl font-medium">Fotos y archivos</h2>
            <p className="text-sm text-muted-foreground">Puedes compartir fotos, referencias visuales —por ejemplo del vestido o la decoración—, inspiración u otros archivos. Hasta 5 imágenes o PDFs, máximo 10 MB cada uno.</p>
          </header>

          <form
            className="grid gap-4"
            aria-busy={pending}
            action={(fd) =>
              startTransition(async () => {
                fd.set("token", token);
                const result = await uploadProjectOnboardingAsset(fd);
                setMessage(result.success ? "Archivo guardado." : result.error);
                if (result.success) {
                  setAssets((prev) => [...prev, { id: result.data.id, filename: result.data.filename }]);
                  router.refresh();
                }
              })
            }
          >
            <label className="onboarding-upload-dropzone flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl px-5 py-6 text-center transition-colors">
              <input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" required className="sr-only" />
              <span className="flex size-11 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm" aria-hidden="true"><UploadCloud className="size-5" /></span>
              <span className="text-sm font-medium">Selecciona un archivo</span><span className="text-xs leading-5 text-muted-foreground">Imagen o PDF · máximo 10 MB</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="grid gap-1.5 text-sm font-medium">¿Cómo debemos usarlo?<select name="purpose" required aria-label="Uso del archivo" className="onboarding-native-select min-h-11 w-full rounded-lg border px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"><option value="">Selecciona una opción</option><option value="invitation">Usar en la invitación</option><option value="reference">Solo referencia</option></select></label><Button disabled={pending} type="submit" variant="outline" className="w-full sm:w-auto">{pending ? <><LoaderCircle className="size-4 animate-spin" /> Subiendo…</> : statusTone(message) === "error" ? "Reintentar subida" : "Subir archivo"}</Button></div>
            <label className="flex items-start gap-2 text-sm leading-5 text-muted-foreground"><input type="checkbox" name="usageConsent" value="true" className="mt-0.5 size-4 accent-foreground" />Autorizo su uso si lo marqué para la invitación.</label>
            {statusTone(message) === "error" && <p className="onboarding-status rounded-lg px-3 py-2 text-xs leading-5" data-tone="error">No pudimos subirlo. Revisa el archivo e inténtalo de nuevo.</p>}
          </form>

          {assets.length ? (
            <ul className="flex flex-col gap-2" data-testid="private-assets-list">
              {assets.map((asset) => (
                <li key={asset.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2"><FileImage className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="min-w-0 truncate">{asset.filename} · {asset.purpose === "invitation" ? "Autorizado para invitación" : asset.purpose === "reference" ? "Solo referencia" : "Sin clasificar"}</span></span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Eliminar ${asset.filename}`}
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        const result = await deleteProjectOnboardingAsset({ token, assetId: asset.id });
                        setMessage(result.success ? "Archivo eliminado." : result.error);
                        if (result.success) {
                          setAssets((prev) => prev.filter((a) => a.id !== asset.id));
                          router.refresh();
                        }
                      })
                    }
                  >
                    Eliminar
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Aún no hay archivos.</p>
          )}

          <div className="onboarding-action-bar flex items-center justify-between gap-4">
            <Button type="button" variant="ghost" onClick={back}>Volver</Button>
            <Button
              type="button"
              onClick={() =>
                startTransition(async () => {
                  const result = await saveProjectOnboardingCheckpoint({
                    token,
                    expectedRevision: revision,
                    currentStep: "revisar",
                  });
                  if (!result.success) {
                    setMessage(result.error);
                    return;
                  }
                  setRevision(result.data.revision);
                  advance();
                })
              }
              disabled={pending}
            >
              Continuar
            </Button>
          </div>
        </section>
      )}

      {currentStep === "revisar" && (
        <section className="novi-onboarding-stage flex flex-col gap-6" data-testid="private-review-screen">
          <header className="max-w-2xl">
            <p className="mb-2 text-sm font-medium text-muted-foreground">Último paso</p>
            <h2 className="text-3xl font-medium tracking-tight">Revisemos tu invitación</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">Confirma los detalles antes de finalizar.</p>
          </header>

          <div className="grid gap-4">
            <article className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <h3 className="font-medium">Datos confirmados</h3>
              <dl className="mt-3 grid text-sm">
                {Object.entries(answers).filter(([key]) => key !== "type").map(([key, value]) => {
                  const field = answerFields.get(key);
                  const displayValue = typeof value === "boolean"
                    ? (value ? "Sí" : "No")
                    : field?.options?.find((option) => option.value === value)?.label ?? String(value);
                  return (
                    <div key={key} className="onboarding-review-row grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-4 py-2.5 first:pt-0 last:pb-0">
                      <dt className="text-muted-foreground">{field?.label ?? key}</dt>
                      <dd className="text-right font-medium leading-5">{displayValue}</dd>
                    </div>
                  );
                })}
                {Object.keys(answers).length === 0 && <p className="text-muted-foreground">Sin respuestas aún.</p>}
              </dl>
            </article>

            <article className="rounded-xl border border-border bg-card p-4 sm:p-5" data-testid="review-brief">
              <h3 className="font-medium">Dirección creativa</h3>
              <dl className="mt-3 grid text-sm">
                {Object.entries(briefAnswers).filter(([key]) => key !== "title").map(([k, v]) => (
                  <div key={k} className="onboarding-review-row grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-4 py-2.5 first:pt-0 last:pb-0"><dt className="text-muted-foreground">{ProjectBriefDefinitionV3.fields.find((field) => field.key === k)?.label ?? k}</dt><dd className="text-right font-medium leading-5">{Array.isArray(v) ? (v as unknown[]).join(", ") : String(v)}</dd></div>
                ))}
                {Object.keys(briefAnswers).length === 0 && <p className="text-muted-foreground">Sin brief aún.</p>}
              </dl>
            </article>

            {assets.length > 0 && (
              <article className="rounded-xl border border-border bg-card p-4 sm:p-5" data-testid="review-assets">
                <h3 className="font-medium">Archivos</h3>
                <ul className="mt-3 text-sm">{assets.map((a) => <li key={a.id}>{a.filename}</li>)}</ul>
              </article>
            )}

            {readiness && readiness.productionPending.length > 0 && (
              <article className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-4 sm:p-5" data-testid="review-pending">
                <h3 className="font-medium">Pendientes de producción</h3>
                <p className="mt-1 text-sm text-muted-foreground">No impiden que Novi prepare el primer diseño.</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                  {readiness.productionPending.map((pendingItem) => <li key={pendingItem.code}>{pendingItem.label}</li>)}
                </ul>
              </article>
            )}
          </div>

          <div className="onboarding-action-bar flex items-center justify-between gap-4">
            <Button type="button" variant="ghost" onClick={back} disabled={pending}>Volver</Button>
            <Button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await completeProjectOnboarding({ token, expectedRevision: revision });
                  if (result.success) router.refresh();
                  else {
                    setMessage(result.error);
                    if (result.code === "REVISION_CONFLICT") setMessage("El formulario cambió; recarga la página.");
                  }
                })
              }
              className="px-5"
              data-testid="complete-onboarding"
            >
              Enviar brief para diseño
            </Button>
          </div>
        </section>
      )}

      {currentStep !== "revisar" && currentStep !== "brief" && currentStep !== "assets" && null}

      <AutosaveStatus message={currentStep === "assets" && statusTone(message) === "error" ? "" : message} />
    </div>
  );
}
