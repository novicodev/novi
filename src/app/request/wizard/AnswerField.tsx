"use client";

import { Controller, type Control } from "react-hook-form";
import { HistoryIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { VisualChoiceCards, type VisualChoiceOption } from "@/components/ui/visual-choice-cards";
import { Field, FieldContent, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import type { FormField } from "@/lib/onboarding/types";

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
};

function renderControl(field: FormField, rhf: { value: unknown; onChange: (v: unknown) => void; onBlur: () => void }, error?: string) {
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
        <Input
          id={field.id}
          type="date"
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={(e) => rhf.onChange(e.target.value)}
          onBlur={rhf.onBlur}
          aria-invalid={invalid}
        />
      );
    case "time":
      return (
        <Input
          id={field.id}
          type="time"
          value={typeof rhf.value === "string" ? rhf.value : ""}
          onChange={(e) => rhf.onChange(e.target.value)}
          onBlur={rhf.onBlur}
          aria-invalid={invalid}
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
          descriptionId={field.help ? `${field.id}-description` : undefined}
          errorId={error ? `${field.id}-error` : undefined}
        />
      );
    }
    case "segmented":
      return <ToggleGroup value={typeof rhf.value === "string" && rhf.value ? [rhf.value] : []} onValueChange={(values) => rhf.onChange(values.at(-1) ?? "")} aria-label={field.label} variant="outline" className="grid w-full grid-cols-2 gap-2">{(field.options ?? []).map((option) => <ToggleGroupItem key={option.value} value={option.value} className="min-h-11 rounded-xl">{option.label}</ToggleGroupItem>)}</ToggleGroup>;
    case "color-choice": {
      const selected = typeof rhf.value === "string" ? rhf.value.split("|").filter(Boolean) : [];
      return <div role="group" aria-label={field.label} className="grid grid-cols-3 gap-2 min-[390px]:grid-cols-6">{(field.options ?? []).map((option) => { const active = selected.includes(option.value); return <button key={option.value} type="button" aria-pressed={active} onClick={() => rhf.onChange(active ? selected.filter((value) => value !== option.value).join("|") : [...selected, option.value].join("|"))} className="flex min-h-16 flex-col items-center justify-center gap-2 rounded-xl border px-2 text-xs aria-pressed:border-foreground aria-pressed:bg-muted"><span aria-hidden="true" className={`size-6 rounded-full border border-border ${option.swatchClassName ?? "bg-muted"}`} />{option.label}</button>; })}</div>;
    }
    case "toggle":
      return (
        // Base UI ToggleGroup: value/onValueChange are ALWAYS arrays (single
        // mode maps a press to [value], a release to []). The boolean answer
        // maps: true → ["si"], false → ["no"], unanswered → [].
        <ToggleGroup
          value={rhf.value === true ? ["si"] : rhf.value === false ? ["no"] : []}
          onValueChange={(groupValue) => rhf.onChange(groupValue[0] === "si")}
          aria-label={field.label}
        >
          <ToggleGroupItem
            value="si"
            className={rhf.value === true ? "bg-muted text-foreground ring-1 ring-foreground/25" : undefined}
          >
            Sí
          </ToggleGroupItem>
          <ToggleGroupItem
            value="no"
            className={rhf.value === false ? "bg-muted text-foreground ring-1 ring-foreground/25" : undefined}
          >
            No
          </ToggleGroupItem>
        </ToggleGroup>
      );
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

export function AnswerField({ field, control, error }: AnswerFieldProps) {
  return (
    <Controller
      control={control}
      name={field.id}
      render={({ field: rhf }) => (
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor={field.control === "visual-choice" || field.control === "color-choice" ? undefined : field.id} id={`${field.id}-label`}>
            {field.label}
          </FieldLabel>
          <FieldContent>
            {renderControl(field, rhf, error)}
            {field.help && field.control !== "date" && <FieldDescription id={`${field.id}-description`}>{field.help}</FieldDescription>}
            {error && <FieldError id={`${field.id}-error`}>{error}</FieldError>}
          </FieldContent>
        </Field>
      )}
    />
  );
}
