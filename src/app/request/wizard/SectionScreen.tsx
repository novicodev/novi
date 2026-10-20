"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { validateSection, wizardDefinition, type SectionValidationIssue } from "@/lib/onboarding/wizard";
import { pickVisibleAnswers, visibleFieldIds } from "@/lib/onboarding/filter";
import { normalizeAnswers } from "@/lib/onboarding/transforms";
import { visibleFields } from "@/lib/onboarding/graph";
import type { AnswersTree, EventType, EventFormDefinition } from "@/lib/onboarding/types";
type WizardCustomer = { name: string; email: string; phone: string };
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AnswerField } from "./AnswerField";
import { OnboardingActionBar, OnboardingFormSection, StepHeader } from "@/components/onboarding/onboarding-primitives";
import { cn } from "@/lib/utils";

/**
 * One wizard section (design D2/D6): RHF form per section with a MANUAL
 * `safeParse` at advance (no @hookform/resolvers). Renders ONLY the fields
 * that survive the wizard definition pipeline (`wizardDefinition`: supersede →
 * capability filter) — non-applicable fields disappear per definition and
 * effective server capabilities.
 *
 * "Tu evento" also carries the FIXED commercial contact block (name/email/
 * phone — D2); email is captured EARLY so the rate-limit fingerprint uses the
 * real email instead of `key:{hash}` (explore gap #7).
 *
 * Presentational: the shell owns the store. On submit the visible answers are
 * merged into the draft store via `onCommit`; re-entering the section
 * rehydrates RHF defaults from the store's answers — no data is ever lost
 * (public R3).
 */

type SectionValues = Record<string, unknown>;

type SectionScreenProps = {
  sectionId: string;
  /** "Tu evento" carries the fixed commercial contact block (D2). */
  contact?: boolean;
  eventType: EventType;
  capabilities: readonly string[];
  /** Stored answers — RHF defaults for this section (back-nav rehydrate). */
  initialAnswers: AnswersTree;
  initialCustomer: WizardCustomer;
  /** Return false (or a Promise resolving false) to keep the user on this section. */
  onCommit: (values: AnswersTree) => void | boolean | Promise<void | boolean>;
  onCustomer: (customer: Partial<WizardCustomer>) => void;
  onNext: () => void;
  onBack: () => void;
  className?: string;
  compactChoices?: boolean;
  definition?: EventFormDefinition;
};

export function SectionScreen({
  sectionId,
  contact = false,
  eventType,
  capabilities,
  initialAnswers,
  initialCustomer,
  onCommit,
  onCustomer,
  onNext,
  onBack,
  className,
  compactChoices = false,
  definition,
}: SectionScreenProps) {
  const section = useMemo(
    () => (definition ?? wizardDefinition(eventType, capabilities)).sections.find((s) => s.id === sectionId) ?? null,
    [definition, eventType, capabilities, sectionId],
  );

  const [issues, setIssues] = useState<SectionValidationIssue[]>([]);
  const headingRef = useRef<HTMLElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, [sectionId]);

  const { control, register, handleSubmit, setFocus, formState: { isSubmitting } } = useForm<SectionValues>({
    defaultValues: {
      ...Object.fromEntries((section?.fields ?? []).map((field) => [field.id, initialAnswers[field.id] ?? ""])),
      ...(contact
        ? { customerName: initialCustomer.name, customerEmail: initialCustomer.email, customerPhone: initialCustomer.phone }
        : {}),
    },
  });
  const watchedValues = useWatch({ control });
  const currentAnswers = normalizeAnswers({ ...initialAnswers, ...watchedValues });
  const renderedFields = visibleFields(section?.fields ?? [], currentAnswers);

  function issueFor(fieldId: string): string | undefined {
    const field = renderedFields.find((candidate) => candidate.id === fieldId);
    if (definition && field && validateSection([field], currentAnswers).length === 0) return undefined;
    return issues.find((issue) => issue.path === fieldId)?.message;
  }

  function renderField(field: (typeof renderedFields)[number]) {
    return <AnswerField key={field.id} field={field} control={control} error={issueFor(field.id)} compactChoices={compactChoices} />;
  }

  const ceremonyDecision = renderedFields.filter((field) => field.id === "hasReligiousCeremony");
  const ceremonyFields = renderedFields.filter((field) => field.id.startsWith("ceremony") && field.id !== "ceremonyInfo");
  const receptionFields = renderedFields.filter((field) => field.id.startsWith("reception"));
  const transportFields = renderedFields.filter((field) => field.id === "hasOrganizedTransport" || field.id.startsWith("transport"));
  const isXvCelebration = eventType === "xv" && sectionId === "xv-celebration";

  async function onSubmit(values: SectionValues) {
    if (!section) return;
    const fields = visibleFields(section.fields, normalizeAnswers({ ...initialAnswers, ...values }));
    const sectionFieldIds = visibleFieldIds({ sections: [{ ...section, fields }] });
    // Commit ONLY this section's visible answers — hidden fields never enter
    // the tree (public R4). Unfilled optional fields submit "" from RHF; the
    // permissive schemas reject "" for regex controls (date/time/guestCount),
    // so empty strings are normalized OUT here — the tree holds only real
    // answers (same semantics as the server-side normalizeAnswers).
    const committed = pickVisibleAnswers(normalizeAnswers(values), sectionFieldIds);
    const sectionIssues = validateSection(fields, committed);
    if (contact && !String(values.customerName ?? "").trim()) {
      sectionIssues.push({ path: "customerName", message: "Campo obligatorio" });
    }
    if (sectionIssues.length > 0) {
      setIssues(sectionIssues);
      setFocus(sectionIssues[0].path);
      return;
    }
    setIssues([]);
    const committedSuccessfully = await onCommit(committed);
    if (committedSuccessfully === false) return;
    if (contact) {
      onCustomer({
        name: String(values.customerName ?? "").trim(),
        email: String(values.customerEmail ?? "").trim(),
        phone: String(values.customerPhone ?? "").trim(),
      });
    }
    onNext();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className={cn("flex flex-col gap-8", className)} data-onboarding-section={sectionId}>
      <StepHeader
        title={undefined}
        description={contact ? "Solo necesitamos una forma de mantenernos en contacto." : sectionId === "event-essentials" ? "Cuéntanos los datos que definen la fecha." : sectionId === "event-logistics" ? "Esto nos ayuda a preparar el tono y la logística de tu invitación." : undefined}
      />
      <span ref={headingRef} id={`wizard-heading-${sectionId}`} tabIndex={-1} aria-live="polite" className="sr-only focus:outline-none">{section?.label ?? "Tu evento"}</span>
      {isXvCelebration ? (
        <div className="flex flex-col gap-7">
          <FieldGroup>{ceremonyDecision.map(renderField)}</FieldGroup>
          {ceremonyFields.length > 0 && (
            <OnboardingFormSection title="Ceremonia religiosa" description="Comparte el lugar, la dirección, la hora y el enlace de Maps de la ceremonia.">
              <FieldGroup>{ceremonyFields.map(renderField)}</FieldGroup>
            </OnboardingFormSection>
          )}
          <OnboardingFormSection title="Recepción" description="Comparte el lugar, la dirección, la hora y el enlace de Maps de la recepción.">
            <FieldGroup>{receptionFields.map(renderField)}</FieldGroup>
          </OnboardingFormSection>
          {transportFields.length > 0 && <OnboardingFormSection title="Transporte organizado" description="El punto de encuentro y la salida son distintos del lugar de celebración.">
            <FieldGroup>{transportFields.map(renderField)}</FieldGroup>
          </OnboardingFormSection>}
        </div>
      ) : (
      <FieldGroup>
        {contact && (
          <>
            <Field data-invalid={!!issueFor("customerName")}>
              <FieldLabel htmlFor="customerName">Tu nombre completo</FieldLabel>
              <FieldContent>
                <Input id="customerName" {...register("customerName")} autoComplete="name" aria-invalid={!!issueFor("customerName")} />
                {issueFor("customerName") && <FieldError>{issueFor("customerName")}</FieldError>}
              </FieldContent>
            </Field>
            <Field>
              <FieldLabel htmlFor="customerEmail">Email</FieldLabel>
              <FieldContent>
                <Input id="customerEmail" type="email" {...register("customerEmail")} autoComplete="email" />
              </FieldContent>
            </Field>
            <Field>
              <FieldLabel htmlFor="customerPhone">Teléfono / WhatsApp</FieldLabel>
              <FieldContent>
                <Input id="customerPhone" {...register("customerPhone")} autoComplete="tel" />
              </FieldContent>
            </Field>
          </>
        )}
        {renderedFields.map(renderField)}
      </FieldGroup>
      )}
      <OnboardingActionBar onBack={onBack} nextType="submit" nextDisabled={isSubmitting} />
    </form>
  );
}
