"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useWizardStore } from "@/stores/wizardStore";
import {
  pickDefaultPackage,
  WIZARD_STEPS,
  type WizardPackage,
} from "@/lib/onboarding/wizard";
import type { CreateProjectDraftResult } from "@/lib/actions/events";
import { cn } from "@/lib/utils";
import { TypeScreen } from "./TypeScreen";
import { SectionScreen } from "./SectionScreen";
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
 * - Wizard state ≠ persisted truth: on "Crear proyecto" the action validates,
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
  const setEventType = useWizardStore((s) => s.setEventType);
  const setPackage = useWizardStore((s) => s.setPackage);
  const setTemplate = useWizardStore((s) => s.setTemplate);
  const setCustomer = useWizardStore((s) => s.setCustomer);
  const setSectionAnswers = useWizardStore((s) => s.setSectionAnswers);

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
  const capabilities = selectedPackage?.capabilities ?? [];

  if (result?.success) {
    return <SuccessView result={result} />;
  }

  const advance = () => setStepIndex((i) => Math.min(i + 1, WIZARD_STEPS.length - 1));
  const back = () => setStepIndex((i) => Math.max(i - 1, 0));

  return (
    <div className="flex flex-col gap-8" data-testid="wizard-shell">
      <nav aria-label="Progreso del formulario" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {WIZARD_STEPS.map((step, i) => {
          const isCurrent = i === stepIndex;
          const isPast = i < stepIndex;
          return (
            <span
              key={step.id}
              className={cn(
                "flex items-center gap-3",
                isCurrent && "font-semibold text-foreground",
                isPast && "text-foreground/70",
              )}
            >
              {i > 0 && <span aria-hidden="true" className="text-muted-foreground/60">→</span>}
              {step.label}
            </span>
          );
        })}
      </nav>

      {WIZARD_STEPS[stepIndex].id === "tipo" && (
        <TypeScreen
          onSelect={(type) => {
            setEventType(type);
            advance();
          }}
        />
      )}
      {WIZARD_STEPS[stepIndex].id === "tu-evento" && eventType && (
        <SectionScreen
          sectionId="event"
          contact
          eventType={eventType}
          capabilities={capabilities}
          initialAnswers={answers}
          initialCustomer={customer}
          onCommit={setSectionAnswers}
          onCustomer={setCustomer}
          onNext={advance}
          onBack={back}
        />
      )}
      {WIZARD_STEPS[stepIndex].id === "informacion" && eventType && (
        <SectionScreen
          sectionId="content"
          eventType={eventType}
          capabilities={capabilities}
          initialAnswers={answers}
          initialCustomer={customer}
          onCommit={setSectionAnswers}
          onCustomer={setCustomer}
          onNext={advance}
          onBack={back}
        />
      )}
      {WIZARD_STEPS[stepIndex].id === "revisar" && eventType && (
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
          idempotencyKey={idempotencyKey}
          onBack={back}
          onCreated={setResult}
        />
      )}
    </div>
  );
}