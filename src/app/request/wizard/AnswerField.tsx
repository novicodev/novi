"use client";
/* eslint-disable @next/next/no-img-element -- Small fixed drawings of public, already at their size. */

import { Controller, type Control } from "react-hook-form";
import { CheckIcon, HistoryIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LocalizedDateInput } from "@/components/ui/localized-date-input";
import { LocalizedTimeInput } from "@/components/ui/localized-time-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VisualChoiceCards, type VisualChoiceOption } from "@/components/ui/visual-choice-cards";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { isGoogleMapsUrl } from "@/lib/forms/maps";
import { tidyAnswer } from "@/lib/onboarding/section-draft";
import type { FormField } from "@/lib/onboarding/types";
import { cn } from "@/lib/utils";

/**
 * One declarative question rendered from its `FormField` definition (WU-2).
 *
 * The control is chosen by `field.control` (text/textarea/date/time/select/
 * toggle) — NO per-field JSX conditionals in the section screens; the registry
 * drives rendering (ADR-0008 invariant 5). Value flow goes through RHF's
 * `Controller` for every control so select/toggle (non-native) behave like the
 * text inputs. Validation is manual (`validateSection` at advance) — no
 * `@hookform/resolvers` (design Testing Strategy).
 */

type SectionValues = Record<string, unknown>;

type AnswerFieldProps = {
  field: FormField;
  control: Control<SectionValues>;
  error?: string;
  /** Preserves the denser horizontal XV treatment. */
  compactChoices?: boolean;
};

function renderControl(
  field: FormField,
  rhf: { value: unknown; onChange: (v: unknown) => void; onBlur: () => void },
  error?: string,
  compactChoices = false,
) {
  const invalid = !!error;
  switch (field.control) {
    case "textarea":
      return (
        <Textarea
          id={field.id}
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={(e) => rhf.onChange(e.target.value)}
          onBlur={rhf.onBlur}
          placeholder={field.placeholder}
          maxLength={field.maxLength}
          rows={4}
          aria-invalid={invalid}
        />
      );
    case "date":
      return (
        <LocalizedDateInput
          id={field.id}
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={rhf.onChange}
          onBlur={rhf.onBlur}
          invalid={invalid}
          title={field.label}
        />
      );
    case "time":
      return (
        <LocalizedTimeInput
          id={field.id}
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={rhf.onChange}
          onBlur={rhf.onBlur}
          invalid={invalid}
          title={field.label}
        />
      );
    case "select":
      return (
        <Select
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onValueChange={(v) => rhf.onChange(v)}
          onOpenChange={(open) => {
            if (!open) rhf.onBlur();
          }}
        >
          <SelectTrigger className="w-full" aria-label={field.label} aria-invalid={invalid}>
            {/* Explicit children win over base-ui's items-prop label lookup
                (children-Item usage leaves the store's items empty, so the
                value would render as the raw option value otherwise). */}
            <SelectValue placeholder={field.placeholder ?? "Selecciona…"}>
              {field.options?.find((o) => o.value === rhf.value)?.label}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(field.options ?? []).map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    case "visual-choice": {
      const value = typeof rhf.value === "string" ? rhf.value : "";
      const options: VisualChoiceOption[] = [...(field.options ?? [])];
      if (value && !options.some((option) => option.value === value)) {
        options.push({
          value,
          label: value,
          description: "Respuesta guardada anteriormente. Puedes conservarla o elegir una nueva opción.",
          icon: HistoryIcon,
        });
      }
      return (
        <VisualChoiceCards
          id={field.id}
          label={field.label}
          value={value}
          options={options}
          onValueChange={rhf.onChange}
          onBlur={rhf.onBlur}
          invalid={invalid}
          variant={compactChoices ? "row" : "card"}
          descriptionId={field.help ? `${field.id}-description` : undefined}
          errorId={error ? `${field.id}-error` : undefined}
        />
      );
    }
    case "segmented":
      {
        const affirmativeValues = ["yes", "si", "sí"];
        const isYesNo = (field.options?.length === 2)
          && field.options.every((option) => [...affirmativeValues, "no"].includes(option.value.toLowerCase()));
        const options = isYesNo
          ? [...(field.options ?? [])].sort(
              (a, b) => Number(!affirmativeValues.includes(a.value.toLowerCase())) - Number(!affirmativeValues.includes(b.value.toLowerCase())),
            )
          : field.options ?? [];
      return (
        <VisualChoiceCards
          id={field.id}
          label={field.label}
          value={typeof rhf.value === "string" ? rhf.value : ""}
          options={options}
          onValueChange={rhf.onChange}
          onBlur={rhf.onBlur}
          invalid={invalid}
          variant="row"
          className={`${isYesNo ? "onboarding-boolean-choice " : ""}${compactChoices ? "grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2" : "grid-cols-2 sm:grid-cols-3"}`}
          descriptionId={field.help ? `${field.id}-description` : undefined}
          errorId={error ? `${field.id}-error` : undefined}
        />
      );
      }
    case "color-choice": {
      const selected = typeof rhf.value === "string" ? rhf.value.split("|").filter(Boolean) : [];
      return (
        <div role="group" aria-label={field.label} className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {(field.options ?? []).map((option) => {
            const active = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => rhf.onChange((active ? selected.filter((value) => value !== option.value) : [...selected, option.value]).join("|"))}
                className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border bg-card px-2 text-sm transition-[background-color,border-color,box-shadow] hover:border-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span aria-hidden="true" className={cn("relative size-7 rounded-full border border-border", option.swatchClassName ?? "bg-muted")}>
                  {active && <CheckIcon className="absolute -right-2 -top-1 size-4 rounded-full bg-primary p-0.5 text-primary-foreground" strokeWidth={3} />}
                </span>
                {option.label}
              </button>
            );
          })}
        </div>
      );
    }
    case "picture-choice": {
      const selected = typeof rhf.value === "string" ? rhf.value.split("|").filter(Boolean) : [], limit = field.maxChoices ?? Infinity, full = selected.length >= limit;
      return (
        <div role="group" aria-label={field.label} aria-describedby={field.help ? `${field.id}-description` : undefined} className="grid grid-cols-4 gap-1.5 sm:gap-2">
          {(field.options ?? []).map((option) => {
            const position = selected.indexOf(option.value), active = position >= 0;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                // It stays focusable: a full list is said by the counter below, not by taking the option away.
                aria-disabled={(full && !active) || undefined}
                onClick={() => { if (active || !full) rhf.onChange((active ? selected.filter((value) => value !== option.value) : [...selected, option.value]).join("|")); }}
                onBlur={rhf.onBlur}
                className="relative flex flex-col items-center gap-1.5 rounded-xl border bg-card p-1 pb-1.5 text-[13px] sm:p-1.5 sm:pb-2 sm:text-sm transition-[background-color,border-color,opacity] hover:border-foreground/45 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-disabled:cursor-default aria-disabled:opacity-45 aria-disabled:hover:border-border"
              >
                {option.picture && <img src={option.picture} alt="" width={160} height={160} loading="lazy" decoding="async" className="aspect-square w-full rounded-lg object-cover" />}
                {option.label}
                {active && <span className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"><span className="sr-only">, en el lugar </span>{position + 1}</span>}
              </button>
            );
          })}
          {Number.isFinite(limit) && <p role="status" className="col-span-full text-sm text-muted-foreground">{selected.length === 0 ? "Ninguna escogida" : `${selected.length} de ${limit}`}{full ? ". Para cambiar, toca una de las escogidas." : ""}</p>}
        </div>
      );
    }
    case "toggle":
      return (
        <VisualChoiceCards
          id={field.id}
          label={field.label}
          value={rhf.value === true ? "si" : rhf.value === false ? "no" : ""}
          options={[{ value: "si", label: "Sí" }, { value: "no", label: "No" }]}
          onValueChange={(value) => rhf.onChange(value === "si")}
          onBlur={rhf.onBlur}
          invalid={invalid}
          variant="row"
          className="onboarding-boolean-choice grid-cols-2"
          descriptionId={field.help ? `${field.id}-description` : undefined}
          errorId={error ? `${field.id}-error` : undefined}
        />
      );
    case "phone":
    case "maps": {
      const value = typeof rhf.value === "string" ? rhf.value : "";
      return (
        <>
          <Input
            id={field.id}
            type={field.control === "phone" ? "tel" : "text"}
            inputMode={field.control === "phone" ? "tel" : "url"}
            autoCapitalize="none"
            value={value}
            onChange={(e) => rhf.onChange(e.target.value)}
            onBlur={() => { rhf.onChange(tidyAnswer(field, value)); rhf.onBlur(); }}
            placeholder={field.placeholder}
            maxLength={field.maxLength}
            aria-invalid={invalid}
            aria-describedby={error ? `${field.id}-error` : field.help ? `${field.id}-description` : undefined}
          />
          {field.control === "maps" && isGoogleMapsUrl(value) && (
            <a href={value} target="_blank" rel="noopener noreferrer" className="onboarding-link w-fit">Comprobar el lugar<span className="sr-only"> (abre en otra pestaña)</span></a>
          )}
        </>
      );
    }
    case "text":
    default:
      return (
        <Input
          id={field.id}
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={(e) => rhf.onChange(e.target.value)}
          onBlur={rhf.onBlur}
          placeholder={field.placeholder}
          maxLength={field.maxLength}
          aria-invalid={invalid}
        />
      );
  }
}

export function AnswerField({ field, control, error, compactChoices = false }: AnswerFieldProps) {
  return (
    <Controller
      control={control}
      name={field.id}
      render={({ field: rhf }) => (
        <Field data-invalid={!!error} data-answer={field.id}>
          <FieldLabel htmlFor={["visual-choice", "color-choice", "picture-choice"].includes(field.control) ? undefined : field.id} id={`${field.id}-label`}>
            {field.label}
          </FieldLabel>
          <FieldContent>
            {field.help && ["visual-choice", "picture-choice"].includes(field.control) && <FieldDescription id={`${field.id}-description`}>{field.help}</FieldDescription>}
            {renderControl(field, rhf, error, compactChoices)}
            {field.help && !["visual-choice", "picture-choice"].includes(field.control) && <FieldDescription id={`${field.id}-description`}>{field.help}</FieldDescription>}
            {error && <FieldError id={`${field.id}-error`}>{error}</FieldError>}
          </FieldContent>
        </Field>
      )}
    />
  );
}
