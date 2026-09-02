"use client";

import { useMemo, useState } from "react";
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
 * package/template confirmation + "Crear proyecto".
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
    fd.set("brief", JSON.stringify({ definitionId: "brief-v2", definitionVersion: 2, content: briefAnswers }));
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

  const briefEntries = Object.entries(briefAnswers).filter(([, v]) => {
    if (v === undefined || v === null || v === "") return false;
    if (Array.isArray(v) && v.length === 0) return false;
    return true;
  });

  return (
    <section className="flex flex-col gap-8" data-testid="review-screen">
      <header className="flex flex-col gap-2">
        <h2 className="text-2xl font-medium">Revisar</h2>
        <p className="text-sm text-muted-foreground">
          Confirma tus respuestas y elige el paquete y la plantilla de tu invitación.
        </p>
      </header>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 rounded-lg border border-border p-4">
          <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Contacto</h3>
          <dl className="mt-1 flex flex-col gap-1 text-sm">
            <div><dt className="inline text-muted-foreground">Nombre: </dt><dd className="inline">{customer.name}</dd></div>
            {customer.email && <div><dt className="inline text-muted-foreground">Email: </dt><dd className="inline">{customer.email}</dd></div>}
            {customer.phone && <div><dt className="inline text-muted-foreground">Teléfono: </dt><dd className="inline">{customer.phone}</dd></div>}
          </dl>
        </div>
        {answeredSections.map(({ section, answered }) => (
          <div key={section.id} className="flex flex-col gap-1 rounded-lg border border-border p-4">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{section.label}</h3>
            <dl className="mt-1 flex flex-col gap-1 text-sm">
              {answered.map((field) => (
                <div key={field.id}>
                  <dt className="inline text-muted-foreground">{field.label}: </dt>
                  <dd className="inline">{formatAnswer(field, answers[field.id])}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        {briefEntries.length > 0 && (
          <div className="flex flex-col gap-1 rounded-lg border border-border p-4" data-testid="review-brief">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Brief de diseño</h3>
            <dl className="mt-1 flex flex-col gap-1 text-sm">
              {briefEntries.map(([key, value]) => (
                <div key={key}>
                  <dt className="inline text-muted-foreground">{key}: </dt>
                  <dd className="inline">{Array.isArray(value) ? (value as unknown[]).join(", ") : String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        {stagedAssets.length > 0 && (
          <div className="flex flex-col gap-1 rounded-lg border border-border p-4" data-testid="review-assets">
            <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Assets</h3>
            <ul className="mt-1 flex flex-col gap-1 text-sm">
              {stagedAssets.map((asset) => (
                <li key={asset.id}>{asset.name}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <FieldGroup>
        <Field>
          <FieldLabel>Paquete</FieldLabel>
          <FieldContent>
            <Select value={packageId ?? undefined} onValueChange={(v) => { if (v !== null) onPackageChange(v); }}>
              <SelectTrigger data-testid="package-select" aria-label="Paquete">
                {/* Explicit children win over base-ui's items-prop label lookup
                    (children-Item usage leaves the store's items empty). */}
                <SelectValue placeholder="Selecciona un paquete">
                  {packages.find((p) => p.id === packageId)?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {packages.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                    {p.price ? ` — $${p.price.toLocaleString("es-CO")}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>
        <Field>
          <FieldLabel>Plantilla</FieldLabel>
          <FieldContent>
            <Select
              value={templateId ?? undefined}
              onValueChange={(v) => { if (v !== null) onTemplateChange(v); }}
              disabled={!packageId || templates.length === 0}
            >
              <SelectTrigger data-testid="template-select" aria-label="Plantilla">
                <SelectValue placeholder={packageId ? "Selecciona una plantilla" : "Elige primero un paquete"}>
                  {templates.find((t) => t.id === templateId)?.name}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FieldContent>
        </Field>
      </FieldGroup>

      {/* honeypot — hidden from humans, visible to bots (private-first guard) */}
      <input
        type="text"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px]"
      />

      {validationIssues.length > 0 && (
        <p role="alert" aria-live="assertive" className="text-sm text-destructive">
          Completa los campos obligatorios para continuar.
        </p>
      )}
      {submitError && <p role="alert" className="text-sm text-destructive">{submitError}</p>}

      <div className="flex items-center justify-between gap-4">
        <Button type="button" variant="ghost" onClick={onBack} disabled={isSubmitting}>
          Volver
        </Button>
        <Button type="button" onClick={handleCreate} disabled={isSubmitting}>
          {isSubmitting ? "Creando…" : "Crear proyecto"}
        </Button>
      </div>
    </section>
  );
}
