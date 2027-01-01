"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { AnswerField } from "@/app/request/wizard/AnswerField";
import { correctProjectEventAnswers } from "@/lib/actions/events";
import { pickVisibleAnswers, visibleFieldIds } from "@/lib/onboarding/filter";
import { visibleFields } from "@/lib/onboarding/graph";
import { normalizeAnswers } from "@/lib/onboarding/transforms";
import { derivedConfigSummary } from "@/lib/onboarding/correction";
import type { AnswersTree, EventFormDefinition } from "@/lib/onboarding/types";
import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * WU-3 admin correction surface (design D8, invitation-editor R1.1/R2).
 *
 * The admin corrects a PROJECT event from the INPUT side — view the original
 * `form_answers` (read-only), edit the structured/B answers via the SAME
 * `AnswerField` the public wizard renders (registry-driven, supersede-masked:
 * boda shows coupleNames, never the base celebrant), and save via
 * `correctProjectEventAnswers` which re-runs the pure transforms and updates
 * `{form_answers, celebrant, date, time, location, invitation_config}`
 * atomically. `invitation_config` is shown READ-ONLY as the derived display —
 * the transform is its only writer (ADR-0008 invariant 3; no second editor).
 * Pre-onboarding drafts with `form_answers = '{}'` degrade to an empty-answers
 * state without erroring.
 */

type CorrectionMessage = { kind: "success" | "error"; text: string } | null;

type ProjectEventCorrectionProps = {
  eventId: string;
  eventType: string;
  /** Supersede-masked definition (dropSupersededFields applied server-side). */
  fields: EventFormDefinition;
  initialAnswers: AnswersTree;
  /** Derived invitation_config (transform output at read time). */
  initialConfig: InvitationConfig;
  eventName: string;
  /** Only the form: the order page already shows the answers (Datos y fotos). */
  embedded?: boolean;
  /** The caller is still reloading the saved answers. */
  busy?: boolean;
  onSaved?: () => void;
  onCancel?: () => void;
};

export function ProjectEventCorrection({
  eventId,
  eventType,
  fields,
  initialAnswers,
  initialConfig,
  eventName,
  embedded = false,
  busy = false,
  onSaved,
  onCancel,
}: ProjectEventCorrectionProps) {
  const [answers, setAnswers] = useState<AnswersTree>(initialAnswers);
  const [config, setConfig] = useState<InvitationConfig>(initialConfig);
  const [message, setMessage] = useState<CorrectionMessage>(null);
  const [isSaving, setIsSaving] = useState(false);

  const editableFields = fields.sections.flatMap((section) => section.fields);

  const { control, handleSubmit, reset } = useForm<Record<string, unknown>>({
    defaultValues: {
      ...Object.fromEntries(
        editableFields.map((field) => [field.id, initialAnswers[field.id] ?? ""]),
      ),
    },
  });
  const currentValues = useWatch({ control });
  const activeSections = fields.sections
    .map((section) => ({
      ...section,
      fields: visibleFields(section.fields, normalizeAnswers(currentValues)),
    }))
    .filter((section) => section.fields.length > 0);
  const activeFieldIds = visibleFieldIds({ ...fields, sections: activeSections });

  async function onSubmit(values: Record<string, unknown>) {
    // The tree mirrors the wizard's final assembly: type (fixed) + the
    // normalized visible answers. Empty strings are dropped (same semantics as
    // the server-side normalizeAnswers — clearing a field removes the answer).
    const tree: AnswersTree = {
      type: eventType,
      ...pickVisibleAnswers(normalizeAnswers(values), activeFieldIds),
    };
    setIsSaving(true);
    setMessage(null);
    const result = await correctProjectEventAnswers(eventId, tree);
    setIsSaving(false);
    if (result.success) {
      setAnswers(result.data.form_answers);
      setConfig(result.data.invitation_config);
      // Rehydrate the form from the SAVED canonical tree.
      reset(
        Object.fromEntries(
          editableFields.map((field) => [field.id, result.data.form_answers[field.id] ?? ""]),
        ),
      );
      setMessage({ kind: "success", text: "Corrección guardada ✓" });
      onSaved?.();
    } else {
      setMessage({ kind: "error", text: result.error });
    }
  }

  const summaryRows = derivedConfigSummary(config);
  const answerSections = fields.sections
    .map((section) => ({
      ...section,
      fields: visibleFields(section.fields, answers).filter((field) => {
        const value = answers[field.id];
        return value !== undefined && value !== "";
      }),
    }))
    .filter((section) => section.fields.length > 0);

  function answerLabel(field: EventFormDefinition["sections"][number]["fields"][number], value: string | boolean) {
    if (typeof value === "boolean") return value ? "Sí" : "No";
    const options = new Map((field.options ?? []).map((option) => [option.value, option.label]));
    if (field.control === "color-choice" || field.control === "picture-choice") return value.split("|").map((item) => options.get(item) ?? item).join(", ");
    return options.get(value) ?? value;
  }

  const hasAnswers = answerSections.length > 0;

  return (
    <div data-testid="correction-panel" className="flex flex-col gap-8">
      {!embedded && <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium">Corregir respuestas del proyecto</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {eventName} — corrige las respuestas del cliente (entrada) y el sistema
          recalcula la configuración derivada.
        </p>
      </header>}

      {/* 1. Read-only client answers, presented with registry labels instead of internal keys. */}
      {!embedded && <section data-testid="correction-answers" className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Respuestas recibidas</h2>
        {hasAnswers ? (
          <div className="grid gap-4 rounded-lg border p-4 text-sm dark:border-zinc-800">
            {answerSections.map((section) => (
              <section key={section.id} className="grid gap-2">
                <h3 className="text-sm font-medium text-zinc-700 dark:text-zinc-200">{section.label}</h3>
                <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {section.fields.map((field) => (
                    <div key={field.id} className="grid gap-0.5">
                      <dt className="text-xs text-zinc-500">{field.label}</dt>
                      <dd className="text-zinc-900 dark:text-zinc-100">{answerLabel(field, answers[field.id]!)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        ) : (
          <p
            data-testid="correction-empty-answers"
            className="rounded-lg border border-dashed p-4 text-sm text-zinc-500 dark:border-zinc-800"
          >
            Sin respuestas registradas (draft pre-onboarding).
          </p>
        )}
      </section>}

      {/* 2. Editable input — structured essentials + B answers via AnswerField. */}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex min-w-0 flex-col gap-6">
        <FieldGroup>
          {activeSections.map((section) => (
            <fieldset key={section.id} className="flex min-w-0 flex-col gap-4">
              <legend className="text-lg font-medium">{section.label}</legend>
              {section.fields.map((field) => (
                <AnswerField key={field.id} field={field} control={control} />
              ))}
            </fieldset>
          ))}
        </FieldGroup>
        <div className="flex items-center gap-3">
          <Button type="submit" data-testid="correction-save" disabled={isSaving || busy}>
            Guardar corrección
          </Button>
          {onCancel && <Button type="button" variant="outline" disabled={isSaving || busy} onClick={onCancel}>Cancelar</Button>}
          {message && (
            <p
              data-testid="correction-message"
              role={message.kind === "error" ? "alert" : "status"}
              className={
                message.kind === "success"
                  ? "text-sm text-emerald-700 dark:text-emerald-300"
                  : "text-sm text-red-700 dark:text-red-300"
              }
            >
              {message.text}
            </p>
          )}
        </div>
      </form>

      {/* 3. Read-only derived projection — the transform's output, never editable. */}
      {!embedded && <section data-testid="correction-derived-config" className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">
          Configuración derivada (invitation_config — solo lectura)
        </h2>
        <dl className="grid grid-cols-1 gap-2 rounded-lg border p-4 text-sm sm:grid-cols-2 dark:border-zinc-800">
          {summaryRows.map((row) => (
            <div key={row.label} className="flex gap-2">
              <dt className="text-zinc-500">{row.label}</dt>
              <dd className="text-zinc-900 dark:text-zinc-100">
                {row.value === null ? "—" : String(row.value)}
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Calculado automáticamente desde las respuestas — no se edita a mano
          (sync unidireccional determinista).
        </p>
      </section>}
    </div>
  );
}
