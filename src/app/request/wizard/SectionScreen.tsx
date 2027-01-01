"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { validateSection, wizardDefinition, type SectionValidationIssue } from "@/lib/onboarding/wizard";
import { pickVisibleAnswers, visibleFieldIds } from "@/lib/onboarding/filter";
import { tidyAnswer } from "@/lib/onboarding/section-draft";
import { normalizeAnswers } from "@/lib/onboarding/transforms";
import { visibleFields } from "@/lib/onboarding/graph";
import { phrasesInOrder } from "@/lib/onboarding/storyFigures";
import type { AnswersTree, EventType, EventFormDefinition } from "@/lib/onboarding/types";
type WizardCustomer = { name: string; email: string; phone: string };
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AnswerField } from "./AnswerField";
import { OnboardingActionBar, OnboardingFormSection, OnboardingTitle, StepHeader } from "@/components/onboarding/onboarding-primitives";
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

/** Date and time fields keep a hidden native input: their button is what a person uses. */
const ANSWER_CONTROL = 'textarea, input:not([aria-hidden="true"]), button, [role="radio"]';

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
  onBack?: () => void;
  nextLabel?: string;
  backLabel?: string;
  /** Answers written earlier but not saved yet; they win over the stored ones. */
  draft?: AnswersTree;
  /** True when that draft comes from an earlier visit, not from going back. */
  draftRecovered?: boolean;
  onDraft?: (values: AnswersTree) => void;
  /** Opens the screen on one question, for example a missing one. */
  focusField?: string;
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
  nextLabel,
  backLabel,
  draft,
  draftRecovered = false,
  onDraft,
  focusField,
  className,
  compactChoices = false,
  definition,
}: SectionScreenProps) {
  const section = useMemo(
    () => (definition ?? wizardDefinition(eventType, capabilities)).sections.find((s) => s.id === sectionId) ?? null,
    [definition, eventType, capabilities, sectionId],
  );

  const [issues, setIssues] = useState<SectionValidationIssue[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function focusAnswer(fieldId: string) {
    const answer = formRef.current?.querySelector<HTMLElement>(`[data-answer="${fieldId}"]`);
    answer?.scrollIntoView({ block: "center" });
    answer?.querySelector<HTMLElement>(ANSWER_CONTROL)?.focus({ preventScroll: true });
  }

  const openSection = useEffectEvent(() => {
    if (focusField) focusAnswer(focusField);
    // Never take the cursor from a field that the person already touched.
    else if (!formRef.current?.contains(document.activeElement)) headingRef.current?.focus({ preventScroll: true });
  });
  useEffect(() => { openSection(); }, [sectionId]);

  const [opened] = useState<SectionValues>(() => Object.fromEntries((section?.fields ?? []).map((field) => [field.id, draft?.[field.id] ?? initialAnswers[field.id] ?? ""])));
  const { control, register, handleSubmit, formState: { isSubmitting } } = useForm<SectionValues>({
    defaultValues: {
      ...opened,
      ...(contact
        ? { customerName: initialCustomer.name, customerEmail: initialCustomer.email, customerPhone: initialCustomer.phone }
        : {}),
    },
  });
  const watchedValues = useWatch({ control });
  const currentAnswers = normalizeAnswers({ ...initialAnswers, ...watchedValues });
  const renderedFields = phrasesInOrder(visibleFields(section?.fields ?? [], currentAnswers), currentAnswers);

  const edited = useRef(false);
  const keepDraft = useEffectEvent((values: SectionValues) => {
    if (Object.keys(opened).some((id) => (values[id] ?? "") !== opened[id])) edited.current = true;
    if (!edited.current) return;
    onDraft?.(pickVisibleAnswers(values, Object.keys(opened)));
  });
  useEffect(() => { keepDraft(watchedValues); }, [watchedValues]);

  function issueFor(fieldId: string): string | undefined {
    const field = renderedFields.find((candidate) => candidate.id === fieldId);
    if (definition && field && validateSection([field], currentAnswers).length === 0) return undefined;
    return issues.find((issue) => issue.path === fieldId)?.message;
  }

  function renderField(field: (typeof renderedFields)[number]) {
    return <AnswerField key={field.id} field={field} control={control} error={issueFor(field.id)} compactChoices={compactChoices} />;
  }

  const groups = section?.groups ?? [];
  const grouped = new Set(groups.flatMap((group) => group.fieldIds));
  const openIssues = definition ? renderedFields.filter((field) => issueFor(field.id)) : [];

  async function onSubmit(submitted: SectionValues) {
    if (!section) return;
    const values = { ...submitted };
    for (const field of section.fields) values[field.id] = tidyAnswer(field, values[field.id]);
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
      focusAnswer(sectionIssues[0].path);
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
    <form ref={formRef} onSubmit={(event) => { void handleSubmit(onSubmit)(event); }} noValidate className={cn("flex flex-col gap-8", className)} data-onboarding-section={sectionId}>
      <StepHeader
        title={undefined}
        description={contact ? "Solo necesitamos una forma de mantenernos en contacto." : sectionId === "event-essentials" ? "Cuéntanos los datos que definen la fecha." : sectionId === "event-logistics" ? "Esto nos ayuda a preparar el tono y la logística de tu invitación." : undefined}
      />
      {definition && section
        ? <OnboardingTitle headingRef={headingRef} lead={section.title?.[0] ?? section.label} accent={section.title?.[1]} description={section.description} />
        : <span ref={headingRef} id={`wizard-heading-${sectionId}`} tabIndex={-1} aria-live="polite" className="sr-only focus:outline-none">{section?.label ?? "Tu evento"}</span>}
      {draftRecovered && <p role="status" className="onboarding-note">Recuperamos lo que alcanzaste a escribir la última vez.</p>}
      {groups.length > 0 ? (
        <div className="flex flex-col gap-8">
          {renderedFields.some((field) => !grouped.has(field.id)) && <FieldGroup>{renderedFields.filter((field) => !grouped.has(field.id)).map(renderField)}</FieldGroup>}
          {groups.map((group) => {
            const fields = renderedFields.filter((field) => group.fieldIds.includes(field.id));
            return fields.length > 0 && (
              <OnboardingFormSection key={group.title} title={group.title} description={group.description}>
                <FieldGroup>{fields.map(renderField)}</FieldGroup>
              </OnboardingFormSection>
            );
          })}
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
      {openIssues.length > 0 && (
        <button type="button" onClick={() => focusAnswer(openIssues[0].id)} className="onboarding-status rounded-xl px-4 py-3 text-left text-base" data-tone="error" data-testid="open-issues">
          {openIssues.length === 1 ? "Revisa una respuesta: " : `Revisa ${openIssues.length} respuestas. Empieza por: `}<span className="font-semibold">{openIssues[0].label}</span>
        </button>
      )}
      <OnboardingActionBar onBack={onBack} backLabel={backLabel} nextType="submit" nextLabel={isSubmitting ? "Guardando…" : nextLabel} nextDisabled={isSubmitting} />
    </form>
  );
}
