"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ProjectBriefContentSchemaV2 } from "@/lib/project-brief/definition";
import { VISUAL_PREFERENCES, TYPOGRAPHY_OPTIONS } from "@/lib/project-brief/definition";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * Brief de diseño screen (PR2 task 2.1): V2 fields with RHF + Zod.
 * Presentational: shell owns the store; on submit visible brief values are
 * merged via onCommit (never replaces), re-entry rehydrates from initialAnswers.
 */
type BriefScreenProps = {
  initialAnswers: Record<string, unknown>;
  onCommit: (values: Record<string, unknown>) => void;
  onNext: () => void;
  onBack: () => void;
};

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === "string" && value.trim()) return value.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

export function BriefScreen({ initialAnswers, onCommit, onNext, onBack }: BriefScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const { register, handleSubmit, watch, setValue } = useForm<Record<string, unknown>>({
    defaultValues: {
      title: (initialAnswers.title as string) ?? "",
      summary: (initialAnswers.summary as string) ?? "",
      visualPreferences: (initialAnswers.visualPreferences as string[]) ?? [],
      palette: (initialAnswers.palette as string[]) ?? [],
      typography: (initialAnswers.typography as string) ?? "",
      references: Array.isArray(initialAnswers.references) ? (initialAnswers.references as string[]).join("\n") : "",
      desiredElements: Array.isArray(initialAnswers.desiredElements) ? (initialAnswers.desiredElements as string[]).join(", ") : "",
      avoidElements: Array.isArray(initialAnswers.avoidElements) ? (initialAnswers.avoidElements as string[]).join(", ") : "",
      freeStyle: (initialAnswers.freeStyle as string) ?? "",
    },
  });

  const visualPrefs = (watch("visualPreferences") as string[]) ?? [];

  function onSubmit(values: Record<string, unknown>) {
    const visualPreferences = toStringArray(values.visualPreferences);
    const palette = toStringArray(values.palette);
    const references = toStringArray(values.references).flatMap((s) => s.split("\n")).map((s) => s.trim()).filter(Boolean);
    const desiredElements = toStringArray(values.desiredElements);
    const avoidElements = toStringArray(values.avoidElements);

    const candidate: Record<string, unknown> = {
      title: String(values.title ?? "").trim(),
      summary: String(values.summary ?? "").trim(),
      ...(visualPreferences.length ? { visualPreferences } : {}),
      ...(palette.length ? { palette } : {}),
      ...(values.typography ? { typography: String(values.typography) } : {}),
      ...(references.length ? { references } : {}),
      ...(desiredElements.length ? { desiredElements } : {}),
      ...(avoidElements.length ? { avoidElements } : {}),
      ...(String(values.freeStyle ?? "").trim() ? { freeStyle: String(values.freeStyle).trim() } : {}),
    };

    const parsed = ProjectBriefContentSchemaV2.safeParse(candidate);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!map[key]) map[key] = issue.message;
      }
      setErrors(map);
      return;
    }
    setErrors({});
    onCommit(parsed.data as unknown as Record<string, unknown>);
    onNext();
  }

  function toggleVisualPref(value: string) {
    const next = visualPrefs.includes(value) ? visualPrefs.filter((v) => v !== value) : [...visualPrefs, value];
    setValue("visualPreferences", next);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-8" data-testid="brief-screen">
      <header className="flex flex-col gap-2">
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-medium">Brief de diseño</h2>
        <p className="text-sm text-muted-foreground">Cuéntanos el estilo visual que imaginas para tu proyecto.</p>
      </header>
      <FieldGroup>
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="brief-title">Título</FieldLabel>
          <FieldContent>
            <Input id="brief-title" {...register("title")} defaultValue={(initialAnswers.title as string) ?? ""} aria-invalid={!!errors.title} />
            {errors.title && <FieldError>{errors.title}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.summary}>
          <FieldLabel htmlFor="brief-summary">Resumen</FieldLabel>
          <FieldContent>
            <Textarea id="brief-summary" {...register("summary")} defaultValue={(initialAnswers.summary as string) ?? ""} aria-invalid={!!errors.summary} />
            {errors.summary && <FieldError>{errors.summary}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.visualPreferences}>
          <FieldLabel>Preferencias visuales</FieldLabel>
          <FieldContent>
            <div className="flex flex-wrap gap-2">
              {VISUAL_PREFERENCES.map((opt) => (
                <label key={opt} className="flex items-center gap-1 text-sm">
                  <input
                    type="checkbox"
                    checked={visualPrefs.includes(opt)}
                    onChange={() => toggleVisualPref(opt)}
                    aria-label={opt}
                  />
                  {opt}
                </label>
              ))}
            </div>
            {errors.visualPreferences && <FieldError>{errors.visualPreferences}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.palette}>
          <FieldLabel htmlFor="brief-palette">Paleta</FieldLabel>
          <FieldContent>
            <Input id="brief-palette" placeholder="#ffffff, pasteles" {...register("palette")} aria-invalid={!!errors.palette} />
            {errors.palette && <FieldError>{errors.palette}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.typography}>
          <FieldLabel htmlFor="brief-typography">Tipografía</FieldLabel>
          <FieldContent>
            <Select
              value={(watch("typography") as string) ?? ""}
              onValueChange={(v) => setValue("typography", v)}
            >
              <SelectTrigger id="brief-typography" aria-label="Tipografía">
                <SelectValue placeholder="Selecciona tipografía">{(watch("typography") as string) ?? ""}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {TYPOGRAPHY_OPTIONS.map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.typography && <FieldError>{errors.typography}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.references}>
          <FieldLabel htmlFor="brief-references">Referencias</FieldLabel>
          <FieldContent>
            <Textarea id="brief-references" placeholder="https://..." {...register("references")} aria-invalid={!!errors.references} />
            {errors.references && <FieldError>{errors.references}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.desiredElements}>
          <FieldLabel htmlFor="brief-desired">Elementos deseados</FieldLabel>
          <FieldContent>
            <Input id="brief-desired" placeholder="flores, luces" {...register("desiredElements")} aria-invalid={!!errors.desiredElements} />
            {errors.desiredElements && <FieldError>{errors.desiredElements}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.avoidElements}>
          <FieldLabel htmlFor="brief-avoid">Elementos a evitar</FieldLabel>
          <FieldContent>
            <Input id="brief-avoid" placeholder="brillos, ... " {...register("avoidElements")} aria-invalid={!!errors.avoidElements} />
            {errors.avoidElements && <FieldError>{errors.avoidElements}</FieldError>}
          </FieldContent>
        </Field>
        <Field data-invalid={!!errors.freeStyle}>
          <FieldLabel htmlFor="brief-freeStyle">Estilo libre</FieldLabel>
          <FieldContent>
            <Textarea id="brief-freeStyle" {...register("freeStyle")} aria-invalid={!!errors.freeStyle} />
            {errors.freeStyle && <FieldError>{errors.freeStyle}</FieldError>}
          </FieldContent>
        </Field>
      </FieldGroup>
      <div className="flex items-center justify-between gap-4">
        <Button type="button" variant="ghost" onClick={onBack}>Volver</Button>
        <Button type="submit">Continuar</Button>
      </div>
    </form>
  );
}
