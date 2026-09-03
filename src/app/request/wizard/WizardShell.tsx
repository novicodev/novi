"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useWizardStore } from "@/stores/wizardStore";
import {
  pickDefaultPackage,
  WIZARD_STEPS,
  type WizardPackage,
  evaluateWizardRoute,
  conceptualWizardStep,
  routeSectionIds,
  wizardDefinition,
  wizardRouteSteps,
} from "@/lib/onboarding/wizard";
import type { CreateProjectDraftResult } from "@/lib/actions/events";
import { cn } from "@/lib/utils";
import { TypeScreen } from "./TypeScreen";
import { SectionScreen } from "./SectionScreen";
import { BriefScreen } from "./BriefScreen";
import { AssetsScreen } from "./AssetsScreen";
import { ReviewScreen } from "./ReviewScreen";
import { SuccessView } from "./SuccessView";

/**
 * Public event wizard shell (WU-2, design D2/D3, ADR-0008).
 *
 * - THE single store connector: screens are presentational (props in, callbacks
 *   out) so they stay SSR-testable and thin.
 * - Mounts the packages catalog (anon read: id/name/price/capabilities) and
 *   sets the DEFAULT package = cheapest (D3) — the section screens render with
 *   its capabilities from the start. Templates load per package via the
 *   `package_templates` junction (ProjectForm pattern).
 * - Conceptual UNNUMBERED navigation state machine (ADR-0008 #5): the step
 *   list reads Tipo de evento → Tu evento → Información → Revisar — never
 *   "Paso N". Draft data lives in the zustand store, so back-nav never loses
 *   data (public R3).
 * - Email is captured early in "Tu evento" so the createProjectDraft
 *   rate-limit fingerprint uses the real email (explore gap #7).
 * - Wizard state ≠ persisted truth: on "Enviar solicitud" the action validates,
 *   transforms server-side and persists via RPC v2 → form_answers (R5).
 */

type TemplateRow = { id: string; name: string; definition_ref: string };

export function WizardShell() {
  const [packages, setPackages] = useState<WizardPackage[]>([]);
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [result, setResult] = useState<CreateProjectDraftResult | null>(null);
  const [idempotencyKey] = useState(() => globalThis.crypto.randomUUID());

  const eventType = useWizardStore((s) => s.eventType);
  const customer = useWizardStore((s) => s.customer);
  const answers = useWizardStore((s) => s.answers);
  const packageId = useWizardStore((s) => s.packageId);
  const templateId = useWizardStore((s) => s.templateId);
  const briefAnswers = useWizardStore((s) => s.briefAnswers);
  const stagedAssets = useWizardStore((s) => s.stagedAssets);
  const setEventType = useWizardStore((s) => s.setEventType);
  const setPackage = useWizardStore((s) => s.setPackage);
  const setTemplate = useWizardStore((s) => s.setTemplate);
  const setCustomer = useWizardStore((s) => s.setCustomer);
  const setSectionAnswers = useWizardStore((s) => s.setSectionAnswers);
  const setBriefAnswers = useWizardStore((s) => s.setBriefAnswers);
  const addStagedAssets = useWizardStore((s) => s.addStagedAssets);
  const removeStagedAsset = useWizardStore((s) => s.removeStagedAsset);
  const discardedFieldIds = useWizardStore((s) => s.discardedFieldIds);
  const setRoute = useWizardStore((s) => s.setRoute);
  const checkpoint = useWizardStore((s) => s.checkpoint);
  const [stagedFileMap, setStagedFileMap] = useState<Map<string, File>>(new Map());

  function handleAddStagedAssets(assets: import("@/lib/onboarding/wizard").StagedAssetMeta[], files?: File[]) {
    addStagedAssets(assets);
    if (files && files.length) {
      setStagedFileMap((prev) => {
        const next = new Map(prev);
        assets.forEach((a, i) => {
          const f = files[i];
          if (f) next.set(a.id, f);
        });
        return next;
      });
    }
  }
  function handleRemoveStagedAsset(id: string) {
    removeStagedAsset(id);
    setStagedFileMap((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }

  // Packages (anon catalog read, ordered cheapest-first for the D3 default).
  useEffect(() => {
    let cancelled = false;
    createClient()
      .from("packages")
      .select("id, name, price, capabilities")
      .order("price")
      .then(({ data }) => {
        if (cancelled) return;
        const rows = (data ?? []) as WizardPackage[];
        setPackages(rows);
        const fallback = pickDefaultPackage(rows);
        if (fallback) setPackage(fallback.id);
      });
    return () => {
      cancelled = true;
    };
  }, [setPackage]);

  // Templates limited by the package_templates junction (D3). No package → no
  // junction → render-time empty list (never a synchronous setState in effect).
  useEffect(() => {
    if (!packageId) return;
    let cancelled = false;
    createClient()
      .from("package_templates")
      .select("template_id, templates(id, name, definition_ref)")
      .eq("package_id", packageId)
      .then(({ data }) => {
        if (cancelled) return;
        const rows = (data ?? []) as Array<{ templates?: TemplateRow | TemplateRow[] | null }>;
        const list = rows.flatMap((row) => {
          if (Array.isArray(row.templates)) return row.templates;
          return row.templates ? [row.templates] : [];
        });
        setTemplates(list);
        // Keep the selected template when it still belongs to the junction;
        // otherwise default to the junction's first template.
        const current = useWizardStore.getState().templateId;
        if (!current || !list.some((t) => t.id === current)) {
          const first = list[0];
          if (first) setTemplate(first.id);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [packageId, setTemplate]);

  const selectedPackage = packages.find((p) => p.id === packageId);
  const capabilities = useMemo(() => selectedPackage?.capabilities ?? [], [selectedPackage]);
  const definition = useMemo(() => eventType ? wizardDefinition(eventType, capabilities) : null, [eventType, capabilities]);
  const resolvedRoute = useMemo(() => definition ? evaluateWizardRoute(definition, answers) : null, [definition, answers]);
  const resolvedSections = useMemo(() => definition && resolvedRoute ? routeSectionIds(definition, resolvedRoute) : [], [definition, resolvedRoute]);
  const routeSteps = useMemo(() => wizardRouteSteps(resolvedSections), [resolvedSections]);
  const currentStep = routeSteps[Math.min(stepIndex, routeSteps.length - 1)] ?? "tipo";
  const conceptualCurrent = conceptualWizardStep(currentStep);

  useEffect(() => {
    checkpoint("event-form", 1);
  }, [checkpoint, eventType, customer, answers, packageId, templateId, discardedFieldIds, briefAnswers, stagedAssets]);

  if (result?.success) {
    return <SuccessView result={result} />;
  }

  const advance = () => {
    if (definition) setRoute(evaluateWizardRoute(definition, useWizardStore.getState().answers));
    setStepIndex((i) => Math.min(i + 1, routeSteps.length - 1));
  };
  const back = () => setStepIndex((i) => Math.max(i - 1, 0));

  return (
    <div className="flex flex-col gap-8" data-testid="wizard-shell">
      <nav aria-label="Progreso del formulario" data-testid="wizard-milestones" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-medium text-foreground">{WIZARD_STEPS.find((step) => step.id === conceptualCurrent)?.label}</span>
          <span className="text-muted-foreground">
            {WIZARD_STEPS.findIndex((step) => step.id === conceptualCurrent) + 1} de {WIZARD_STEPS.length}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
          {WIZARD_STEPS.map((step, index) => {
            const currentIndex = WIZARD_STEPS.findIndex((item) => item.id === conceptualCurrent);
            return (
              <span
                key={step.id}
                className={cn(
                  "h-1 rounded-full bg-border transition-colors",
                  index <= currentIndex && "bg-foreground",
                )}
              />
            );
          })}
        </div>
        <div className="hidden items-center justify-between gap-3 text-xs text-muted-foreground md:flex">
          {WIZARD_STEPS.map((step) => {
          const isCurrent = step.id === conceptualCurrent;
          const isPast = WIZARD_STEPS.findIndex((item) => item.id === step.id) < WIZARD_STEPS.findIndex((item) => item.id === conceptualCurrent);
          return (
            <span
              key={step.id} aria-current={step.id === conceptualCurrent ? "step" : undefined}
              className={cn(
                "text-center",
                isCurrent && "font-semibold text-foreground",
                isPast && "text-foreground/70",
              )}
            >
              {step.label}
            </span>
          );
          })}
        </div>
      </nav>
      {discardedFieldIds.length > 0 && (
        <p role="status" aria-live="polite" data-testid="discard-notice">
          Cambiamos tu respuesta y quitamos {discardedFieldIds.length} dato{discardedFieldIds.length === 1 ? "" : "s"} que ya no aplica{discardedFieldIds.length === 1 ? "" : "n"}.
        </p>
      )}

      {currentStep === "tipo" && (
        <TypeScreen
          onSelect={(type) => {
            setEventType(type);
            advance();
          }}
        />
      )}
      {currentStep !== "tipo" && currentStep !== "revisar" && currentStep !== "brief" && currentStep !== "assets" && eventType && definition?.sections.some((section) => section.id === currentStep) ? (
        <SectionScreen
          sectionId={currentStep}
          contact={currentStep === "contact"}
          eventType={eventType}
          capabilities={capabilities}
          initialAnswers={answers}
          initialCustomer={customer}
          onCommit={setSectionAnswers}
          onCustomer={setCustomer}
          onNext={advance}
          onBack={back}
        />
      ) : null}
      {currentStep === "brief" && (
        <BriefScreen
          initialAnswers={briefAnswers}
          eventType={eventType ?? undefined}
          onCommit={setBriefAnswers}
          onNext={advance}
          onBack={back}
        />
      )}
      {currentStep === "assets" && (
        <AssetsScreen
          stagedAssets={stagedAssets}
          onAdd={handleAddStagedAssets}
          onRemove={handleRemoveStagedAsset}
          onNext={advance}
          onBack={back}
        />
      )}
      {currentStep === "revisar" && eventType && (
        <ReviewScreen
          eventType={eventType}
          customer={customer}
          answers={answers}
          packageId={packageId}
          templateId={templateId}
          onPackageChange={(id) => setPackage(id)}
          onTemplateChange={(id) => setTemplate(id)}
          packages={packages}
          templates={packageId ? templates : []}
          reachableFieldIds={resolvedRoute?.reachableFieldIds}
          idempotencyKey={idempotencyKey}
          onBack={back}
          onCreated={setResult}
          briefAnswers={briefAnswers}
          stagedAssets={stagedAssets}
          stagedFiles={Array.from(stagedFileMap.values())}
        />
      )}
    </div>
  );
}
