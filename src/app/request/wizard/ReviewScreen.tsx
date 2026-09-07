"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, FileText, ImageIcon, Palette, UserRound } from "lucide-react";
import type { CreateProjectDraftResult } from "@/lib/actions/events";
import { createClientProject } from "@/lib/actions/create-client-project";
import { EventFormAnswersSchema } from "@/lib/onboarding/answersSchema";
import {
  validateWizardTree,
  wizardDefinition,
  type SectionValidationIssue,
  type WizardPackage,
} from "@/lib/onboarding/wizard";
import { pickVisibleAnswers, visibleFieldIds } from "@/lib/onboarding/filter";
import type { AnswersTree, EventType, FormField } from "@/lib/onboarding/types";
import type { WizardCustomer } from "@/stores/wizardStore";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldContent, FieldGroup, FieldLabel } from "@/components/ui/field";

/**
 * Final wizard screen (design D3/D6, public R5): summary of the answers +
 * package/template confirmation + "Enviar solicitud".
 *
 * - Package (default = cheapest at mount, confirmed/changed HERE) and template
 *   (junction-limited by `package_templates`) — the SAME catalog pattern the
 *   old ProjectForm used.
 * - Changing the package re-filters the summary (capabilities re-derive the
 *   visible set); re-enabled fields stay OPTIONAL — never block (D6).
 * - Final validation RE-RUNS before create: per-section required over the
 *   stored tree with the ACTUAL package (validateWizardTree) + the permissive
 *   server-side shape gate (EventFormAnswersSchema). Hidden fields are dropped
 *   from the submitted tree (public R4).
 * - Submit goes through createProjectDraft v2 (canonical answers path) with
 *   honeypot + idempotencyKey intact (public R5.2).
 *
 * Presentational: the shell owns the store (reads + writes flow through props).
 */

type TemplateRow = { id: string; name: string; definition_ref: string };

const BRIEF_FIELD_LABELS: Record<string, string> = {
  title: "Nombre de la invitación",
  summary: "Tu idea",
  creativeReadiness: "Punto de partida creativo",
  visualPreferences: "Estilos que te gustan",
  palette: "Paleta de colores",
  typography: "Estilo de letras",
  references: "Referencias",
  desiredElements: "Elementos que te gustaría incluir",
  avoidElements: "Elementos que prefieres evitar",
  freeStyle: "Otros detalles",
};

type ReviewScreenProps = {
  eventType: EventType;
  customer: WizardCustomer;
  answers: AnswersTree;
  packageId: string | null;
  templateId: string | null;
  onPackageChange: (packageId: string) => void;
  onTemplateChange: (templateId: string) => void;
  packages: WizardPackage[];
  templates: TemplateRow[];
  reachableFieldIds?: readonly string[];
  idempotencyKey: string;
  onBack: () => void;
  onCreated: (result: CreateProjectDraftResult) => void;
  /** Brief snapshot (PR2 linear-append). */
  briefAnswers?: Record<string, unknown>;
  stagedAssets?: Array<{ id: string; name: string; size: number; type: string; objectUrl: string }>;
  stagedFiles?: File[];
};

function presentAnswer(value: unknown): boolean {
  return typeof value === "string" ? value.trim().length > 0 : value !== undefined;
}

function formatAnswer(field: FormField, value: unknown): string {
  if (typeof value === "boolean") return value ? "Sí" : "No";
  return String(value ?? "");
}

export function ReviewScreen({
  eventType,
  customer,
  answers,
  packageId,
  templateId,
  onPackageChange,
  onTemplateChange,
  packages,
  templates,
  reachableFieldIds,
  idempotencyKey,
  onBack,
  onCreated,
  briefAnswers = {},
  stagedAssets = [],
  stagedFiles = [],
}: ReviewScreenProps) {
  const selectedPackage = packages.find((p) => p.id === packageId);
  // Stable reference for useMemo deps: `?? []` would mint a new array every
  // render and invalidate the definition memo on each keystroke.
  const capabilities = useMemo(() => selectedPackage?.capabilities ?? [], [selectedPackage]);
  const def = useMemo(() => wizardDefinition(eventType, capabilities), [eventType, capabilities]);
  const visibleIds = useMemo(() => {
    const ids = visibleFieldIds(def);
    return reachableFieldIds ? ids.filter((id) => reachableFieldIds.includes(id)) : ids;
  }, [def, reachableFieldIds]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [validationIssues, setValidationIssues] = useState<SectionValidationIssue[]>([]);
  const [website, setWebsite] = useState(""); // honeypot

  async function handleCreate() {
    if (!packageId || !templateId) {
      setSubmitError("Selecciona un paquete y una plantilla para continuar.");
      setValidationIssues([]);
      return;
    }
    // Final assembly: hidden fields never enter the submitted tree (R4), and
    // the `type` answer (set by the type screen, not a section field) is
    // joined from the selected eventType — the transform consumes it.
    const committed = {
      type: eventType,
      ...pickVisibleAnswers(answers, visibleIds),
    };
    // Final validation re-runs with the ACTUAL package (R5).
    const issues = validateWizardTree(eventType, capabilities, committed);
    if (issues.length > 0) {
      setValidationIssues(issues);
      setSubmitError(null);
      return;
    }
    const shape = EventFormAnswersSchema.safeParse(committed);
    if (!shape.success) {
      setValidationIssues([]);
      setSubmitError("Revisa los campos del formulario.");
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    setValidationIssues([]);
    // 072 slice 3: route through the client onboarding FormData action.
    // Generates server-owned project-assets paths (projects/{id}/assets/...) and
    // relies on the RPC's deny-by-default RLS. Falls back to createProjectDraft
    // logic via the new action — the legacy path remains untouched for callers
    // that import createProjectDraft directly (spec: no invitation path change).
    const fd = new FormData();
    fd.set("customer", JSON.stringify({ name: customer.name, email: customer.email, phone: customer.phone }));
    fd.set("packageId", packageId);
    fd.set("templateId", templateId);
    fd.set("answers", JSON.stringify(committed));
    fd.set("brief", JSON.stringify({
      definitionId: eventType === "xv" ? "brief-v3" : "brief-v2",
      definitionVersion: eventType === "xv" ? 3 : 2,
      content: briefAnswers,
    }));
    fd.set("idempotencyKey", idempotencyKey);
    fd.set("honeypot", website);
    for (const f of stagedFiles) fd.append("files", f);
    const clientResult = await createClientProject(fd);
    // Map to the legacy CreateProjectDraftResult shape for SuccessView compatibility
    const result: CreateProjectDraftResult = clientResult.success
      ? { success: true, data: { projectId: clientResult.data.projectId, slug: clientResult.data.slug, secureDraftLink: `/${clientResult.data.slug}` } }
      : { success: false, code: clientResult.code, error: clientResult.error };
    onCreated(result);
    if (!clientResult.success) {
      setIsSubmitting(false);
      setSubmitError(clientResult.error);
      return;
    }
  }

  const answeredSections =
    def.sections
      .map((section) => ({
        section,
        answered: section.fields.filter((field) => presentAnswer(answers[field.id])),
      }))
      .filter((entry) => entry.answered.length > 0) ?? [];

  const briefEntries = Object.entries(briefAnswers).filter(([key, v]) => {
    if (key === "title") return false;
    if (v === undefined || v === null || v === "") return false;
    if (Array.isArray(v) && v.length === 0) return false;
    return true;
  });

  return (
    <section className="flex flex-col gap-8" data-testid="review-screen">
      <header className="max-w-2xl">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Último paso</p>
        <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">Revisemos tu invitación</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Confirma los detalles y elige el paquete y estilo que mejor se ajusten a tu celebración.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Tu resumen</h3>
            <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">Puedes volver si quieres cambiar algo</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:col-span-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-muted"><UserRound className="size-4" aria-hidden="true" /></span>
                <h3 className="font-medium">Contacto</h3>
              </div>
              <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                <div><dt className="text-xs text-muted-foreground">Nombre</dt><dd className="mt-0.5 font-medium">{customer.name}</dd></div>
                {customer.email && <div><dt className="text-xs text-muted-foreground">Email</dt><dd className="mt-0.5 break-words font-medium">{customer.email}</dd></div>}
                {customer.phone && <div><dt className="text-xs text-muted-foreground">Teléfono</dt><dd className="mt-0.5 font-medium">{customer.phone}</dd></div>}
              </dl>
            </article>

            {answeredSections.map(({ section, answered }) => (
              <article key={section.id} className="rounded-2xl border border-border bg-background p-5 shadow-sm">
                <h3 className="text-sm font-medium">{section.label}</h3>
                <dl className="mt-4 flex flex-col gap-3 text-sm">
                  {answered.map((field) => (
                    <div key={field.id}>
                      <dt className="text-xs text-muted-foreground">{field.label}</dt>
                      <dd className="mt-0.5 leading-5 text-foreground">{formatAnswer(field, answers[field.id])}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}

            {briefEntries.length > 0 && (
              <article className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:col-span-2" data-testid="review-brief">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-muted"><Palette className="size-4" aria-hidden="true" /></span>
                  <h3 className="font-medium">Dirección creativa</h3>
                </div>
                <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                  {briefEntries.map(([key, value]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted-foreground">{BRIEF_FIELD_LABELS[key] ?? key}</dt>
                      <dd className="mt-0.5 leading-5 text-foreground">{Array.isArray(value) ? (value as unknown[]).join(", ") : String(value)}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            )}

            {stagedAssets.length > 0 && (
              <article className="rounded-2xl border border-border bg-background p-5 shadow-sm sm:col-span-2" data-testid="review-assets">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-muted"><ImageIcon className="size-4" aria-hidden="true" /></span>
                  <h3 className="font-medium">Fotos y archivos</h3>
                </div>
                <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  {stagedAssets.map((asset) => <li key={asset.id} className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2"><FileText className="size-4 text-muted-foreground" aria-hidden="true" />{asset.name}</li>)}
                </ul>
              </article>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-6" aria-label="Enviar solicitud">
          <div className="rounded-2xl border border-border bg-muted/30 p-5">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Tu selección</p>
            <FieldGroup className="mt-5 gap-4">
              <Field>
                <FieldLabel>Paquete</FieldLabel>
                <FieldContent>
                  <Select value={packageId ?? undefined} onValueChange={(v) => { if (v !== null) onPackageChange(v); }}>
                    <SelectTrigger data-testid="package-select" aria-label="Paquete">
                      <SelectValue placeholder="Selecciona un paquete">{packages.find((p) => p.id === packageId)?.name}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {packages.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.price ? ` — $${p.price.toLocaleString("es-CO")}` : ""}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </FieldContent>
              </Field>
              <Field>
                <FieldLabel>Estilo de invitación</FieldLabel>
                <FieldContent>
                  <Select value={templateId ?? undefined} onValueChange={(v) => { if (v !== null) onTemplateChange(v); }} disabled={!packageId || templates.length === 0}>
                    <SelectTrigger data-testid="template-select" aria-label="Estilo de invitación">
                      <SelectValue placeholder={packageId ? "Selecciona un estilo" : "Elige primero un paquete"}>{templates.find((t) => t.id === templateId)?.name}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>{templates.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
                  </Select>
                </FieldContent>
              </Field>
            </FieldGroup>
          </div>

          <div className="rounded-2xl bg-foreground p-5 text-background" aria-labelledby="next-steps-title">
            <div className="flex items-center gap-2"><CheckCircle2 className="size-4" aria-hidden="true" /><h3 id="next-steps-title" className="font-medium">Qué sigue</h3></div>
            <p className="mt-3 text-sm leading-6 text-background/75">Revisaremos tu solicitud y te contactaremos pronto para confirmar los siguientes pasos.</p>
            <p className="mt-3 border-t border-background/20 pt-3 text-sm font-medium leading-6">Incluye hasta dos rondas de ajustes sobre la propuesta.</p>
          </div>

          {/* honeypot — hidden from humans, visible to bots (private-first guard) */}
          <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />

          {validationIssues.length > 0 && <p role="alert" aria-live="assertive" className="text-sm text-destructive">Completa los campos obligatorios para continuar.</p>}
          {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}

          <Button type="button" size="lg" className="w-full" onClick={handleCreate} disabled={isSubmitting}>
            {isSubmitting ? "Enviando…" : "Enviar solicitud"}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={onBack} disabled={isSubmitting}>Volver y editar</Button>
        </aside>
      </div>
    </section>
  );
}
