"use client";

import { Controller, type Control } from "react-hook-form";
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
          value={typeof rhf.value === "string" ? rhf.value : undefined}
          onValueChange={(v) => rhf.onChange(v)}
          onOpenChange={(open) => {
            if (!open) rhf.onBlur();
          }}
        >
          <SelectTrigger aria-label={field.label} aria-invalid={invalid}>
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
          <ToggleGroupItem value="si">Sí</ToggleGroupItem>
          <ToggleGroupItem value="no">No</ToggleGroupItem>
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
          <FieldLabel htmlFor={field.id}>{field.label}</FieldLabel>
          <FieldContent>
            {renderControl(field, rhf, error)}
            {field.help && <FieldDescription>{field.help}</FieldDescription>}
            {error && <FieldError>{error}</FieldError>}
          </FieldContent>
        </Field>
      )}
    />
  );
}