"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Circle, Diamond, Flower2, ImageIcon, Leaf, PenLine, Sparkles, Sun, type LucideIcon } from "lucide-react";
import {
  PALETTE_TOKENS,
  CREATIVE_READINESS_OPTIONS,
  ProjectBriefContentSchemaV2,
  ProjectBriefContentSchemaV3,
  TYPOGRAPHY_OPTIONS,
  VISUAL_PREFERENCES,
  V2_VISUAL_PREFERENCES_MAX,
  V3_PALETTE_MAX,
  V3_SENSATIONS_MAX,
  XV_CREATIVE_APPROACHES,
  XV_SENSATIONS,
} from "@/lib/project-brief/definition";
import type { EventType } from "@/lib/onboarding/types";
import { commitAndAdvance } from "@/lib/onboarding/commit";
import { OnboardingActionBar } from "@/components/onboarding/onboarding-primitives";
import {
  Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel,
  FieldLegend, FieldSet,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

type BriefScreenProps = {
  initialAnswers: Record<string, unknown>;
  /** Return false (or resolve false) to keep the user on this screen. */
  onCommit: (values: Record<string, unknown>) => void | boolean | Promise<void | boolean>;
  onNext: () => void;
  onBack: () => void;
  eventType?: EventType;
  className?: string;
};

type StyleOption = {
  value: (typeof VISUAL_PREFERENCES)[number];
  label: string;
  description: string;
  icon: LucideIcon;
  sampleClassName: string;
};

const STYLE_OPTIONS: StyleOption[] = [
  { value: "minimalista", label: "Minimalista", description: "Limpio y sereno", icon: Circle, sampleClassName: "font-sans tracking-[0.35em]" },
  { value: "elegante", label: "Elegante", description: "Sutil y refinado", icon: Diamond, sampleClassName: "font-serif text-2xl italic" },
  { value: "romantico", label: "Romántico", description: "Suave y cercano", icon: Flower2, sampleClassName: "font-display text-2xl italic" },
  { value: "moderno", label: "Moderno", description: "Gráfico y actual", icon: Sparkles, sampleClassName: "font-sans text-xl font-semibold tracking-tight" },
  { value: "rustico", label: "Rústico", description: "Natural y cálido", icon: Leaf, sampleClassName: "font-serif text-xl" },
  { value: "vintage", label: "Vintage", description: "Clásico con carácter", icon: Sun, sampleClassName: "font-serif text-xl tracking-wide" },
  { value: "bohemio", label: "Bohemio", description: "Libre y artesanal", icon: Flower2, sampleClassName: "font-display text-2xl" },
  { value: "clasico", label: "Clásico", description: "Atemporal y formal", icon: Diamond, sampleClassName: "font-serif text-xl uppercase tracking-[0.18em]" },
  { value: "princesa", label: "Princesa", description: "Soñador y delicado", icon: Sparkles, sampleClassName: "font-display text-2xl italic" },
  { value: "floral", label: "Floral", description: "Flores y naturaleza", icon: Flower2, sampleClassName: "font-display text-2xl" },
  { value: "glam", label: "Glam", description: "Brillo y presencia", icon: Diamond, sampleClassName: "font-serif text-2xl" },
  { value: "fantasia", label: "Fantasía", description: "Mágico e imaginativo", icon: Sparkles, sampleClassName: "font-display text-2xl" },
  { value: "coquette", label: "Coquette", description: "Dulce y coqueto", icon: Flower2, sampleClassName: "font-display text-2xl italic" },
];

const PALETTE_OPTIONS: Record<(typeof PALETTE_TOKENS)[number], { label: string; description: string; colors: [string, string, string] }> = {
  neutros: { label: "Neutros", description: "Suaves y atemporales", colors: ["#eee8dc", "#b5aa9b", "#4e4843"] },
  pasteles: { label: "Pasteles", description: "Ligeros y luminosos", colors: ["#f4ced9", "#d7e3f1", "#f3e5ad"] },
  vibrantes: { label: "Vibrantes", description: "Alegres y expresivos", colors: ["#e85772", "#f5ac36", "#247b87"] },
  tierra: { label: "Tierra", description: "Cálidos y naturales", colors: ["#d49a69", "#926145", "#4c6a4b"] },
  monocromo: { label: "Monocromo", description: "Gráfico y sobrio", colors: ["#f1f0ec", "#999894", "#292927"] },
  jewel: { label: "Tonos joya", description: "Profundos y sofisticados", colors: ["#7c3146", "#17675f", "#224d78"] },
};

const TYPOGRAPHY_LABELS: Record<string, string> = {
  serif: "Editorial", sans: "Limpia y simple", script: "Manuscrita",
  moderna: "Moderna", clasica: "Clásica", elegante: "Elegante",
};

function splitList(value: unknown, separator: RegExp = /[,\n]/): string[] {
  if (Array.isArray(value)) return value.map(String).map((item) => item.trim()).filter(Boolean);
  if (typeof value !== "string") return [];
  return value.split(separator).map((item) => item.trim()).filter(Boolean);
}

const XV_SENSATION_LABELS: Record<(typeof XV_SENSATIONS)[number], string> = {
  alegre: "Alegre",
  elegante: "Elegante",
  delicada: "Delicada",
  magica: "Mágica",
  moderna: "Moderna",
  energica: "Enérgica",
  intima: "Íntima",
  sofisticada: "Sofisticada",
};

function XvBriefScreen({ initialAnswers, onCommit, onNext, onBack, className }: BriefScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { headingRef.current?.focus(); }, []);

  const { control, register, handleSubmit, setValue, formState: { isSubmitting } } = useForm<Record<string, unknown>>({
    defaultValues: {
      creativeApproach: initialAnswers.creativeApproach ?? "",
      sensations: initialAnswers.sensations ?? [],
      palette: initialAnswers.palette ?? [],
      summary: initialAnswers.summary ?? "",
      references: Array.isArray(initialAnswers.references) ? initialAnswers.references.join("\n") : "",
      referenceNotes: initialAnswers.referenceNotes ?? "",
      avoidElements: initialAnswers.avoidElements ?? "",
    },
  });
  const creativeApproach = String(useWatch({ control, name: "creativeApproach" }) ?? "");
  const sensations = (useWatch({ control, name: "sensations" }) as string[]) ?? [];
  const palette = (useWatch({ control, name: "palette" }) as string[]) ?? [];
  const summary = String(useWatch({ control, name: "summary" }) ?? "");

  async function submit(values: Record<string, unknown>) {
    const references = splitList(values.references, /\r?\n/);
    const includesReferences = creativeApproach !== "novi_proposes";
    const includesReferenceNotes = creativeApproach === "interpret_references";
    const candidate = {
      title: "Dirección creativa XV",
      summary: String(values.summary ?? "").trim(),
      creativeApproach,
      sensations,
      ...(palette.length ? { palette } : {}),
      ...(includesReferences && references.length ? { references } : {}),
      ...(includesReferenceNotes && String(values.referenceNotes ?? "").trim() ? { referenceNotes: String(values.referenceNotes).trim() } : {}),
      ...(String(values.avoidElements ?? "").trim() ? { avoidElements: String(values.avoidElements).trim() } : {}),
    };
    const parsed = ProjectBriefContentSchemaV3.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    await commitAndAdvance({ value: parsed.data as Record<string, unknown>, commit: onCommit, advance: onNext });
  }

  function updateSensations(next: string[]) {
    if (next.length > V3_SENSATIONS_MAX) {
      setErrors((current) => ({ ...current, sensations: `Puedes elegir hasta ${V3_SENSATIONS_MAX} sensaciones.` }));
      return;
    }
    setErrors((current) => ({ ...current, sensations: "" }));
    setValue("sensations", next, { shouldDirty: true });
  }

  function updatePalette(next: string[]) {
    if (next.length > V3_PALETTE_MAX) {
      setErrors((current) => ({ ...current, palette: `Puedes elegir hasta ${V3_PALETTE_MAX} paletas.` }));
      return;
    }
    setErrors((current) => ({ ...current, palette: "" }));
    setValue("palette", next, { shouldDirty: true });
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className={cn("xv-brief-screen flex flex-col gap-8", className)} data-testid="brief-screen" data-onboarding-section="brief">
      <header className="xv-brief-intro flex max-w-2xl flex-col gap-2">
        <p className="xv-brief-kicker sr-only">Dirección creativa</p>
        <h2 ref={headingRef} tabIndex={-1} className="xv-brief-title sr-only focus:outline-none">Danos una dirección, no decisiones de diseño</h2>
        <p className="text-sm leading-6 text-muted-foreground">Con estas pistas Novi puede preparar un primer boceto coherente. No necesitas elegir tipografías ni una paleta definitiva.</p>
      </header>

      <FieldGroup className="gap-8">
        <FieldSet data-invalid={!!errors.creativeApproach} className="xv-brief-approach">
          <FieldLegend>¿Cómo quieres que trabajemos la idea?</FieldLegend>
          <ToggleGroup value={creativeApproach ? [creativeApproach] : []} onValueChange={(next) => setValue("creativeApproach", next.at(-1) ?? "", { shouldDirty: true })} aria-label="Cómo trabajar la idea" variant="outline" className="grid w-full gap-2 sm:grid-cols-3">
            <ToggleGroupItem value={XV_CREATIVE_APPROACHES[0]} className="xv-brief-approach-card group h-auto min-h-[4.5rem] whitespace-normal rounded-[14px] px-3 py-3 text-left"><PenLine aria-hidden="true" className="xv-brief-approach-icon" /><span><span className="block font-medium">Ya tenemos una idea</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Cuéntanos cómo la imaginas.</span></span><span aria-hidden="true" className="xv-brief-choice-indicator">✓</span></ToggleGroupItem>
            <ToggleGroupItem value={XV_CREATIVE_APPROACHES[1]} className="xv-brief-approach-card group h-auto min-h-[4.5rem] whitespace-normal rounded-[14px] px-3 py-3 text-left"><ImageIcon aria-hidden="true" className="xv-brief-approach-icon" /><span><span className="block font-medium">Tenemos referencias</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Muéstranos qué les gusta.</span></span><span aria-hidden="true" className="xv-brief-choice-indicator">✓</span></ToggleGroupItem>
            <ToggleGroupItem value={XV_CREATIVE_APPROACHES[2]} className="xv-brief-approach-card group h-auto min-h-[4.5rem] whitespace-normal rounded-[14px] px-3 py-3 text-left"><Sparkles aria-hidden="true" className="xv-brief-approach-icon" /><span><span className="block font-medium">Queremos una propuesta de Novi</span><span className="mt-1 block text-xs font-normal text-muted-foreground">Nos encargamos de plantear la dirección.</span></span><span aria-hidden="true" className="xv-brief-choice-indicator">✓</span></ToggleGroupItem>
          </ToggleGroup>
          {errors.creativeApproach && <FieldError>{errors.creativeApproach}</FieldError>}
        </FieldSet>

        <FieldSet data-invalid={!!errors.sensations} className="xv-brief-sensations">
          <FieldLegend>¿Cómo debería sentirse?</FieldLegend>
          <FieldDescription>Elige de 1 a 3 sensaciones.</FieldDescription>
          <ToggleGroup multiple value={sensations} onValueChange={updateSensations} aria-label="Sensaciones" variant="outline" className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
            {XV_SENSATIONS.map((option) => <ToggleGroupItem key={option} value={option} className="group h-11 rounded-full text-[13px]"><span>{XV_SENSATION_LABELS[option]}</span><span aria-hidden="true" className="xv-brief-choice-indicator">✓</span></ToggleGroupItem>)}
          </ToggleGroup>
          {errors.sensations && <FieldError>{errors.sensations}</FieldError>}
        </FieldSet>

        <FieldSet data-invalid={!!errors.palette} className="xv-brief-palettes">
          <FieldLegend>¿Qué mundo de color te atrae?</FieldLegend>
          <FieldDescription>Opcional. Elige hasta 2 ambientes de color que se sientan cercanos; no fija los colores finales.</FieldDescription>
          <ToggleGroup multiple value={palette} onValueChange={updatePalette} aria-label="Paleta que te atrae" variant="outline" className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            {PALETTE_TOKENS.map((option) => {
              const paletteOption = PALETTE_OPTIONS[option];
              return (
                <ToggleGroupItem key={option} value={option} className="xv-brief-palette-card group h-auto min-h-[6.5rem] items-start justify-start rounded-[14px] px-2.5 py-2.5 text-left">
                  <span className="flex w-full flex-col gap-2">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex -space-x-1.5" aria-hidden="true">
                        {paletteOption.colors.map((color) => <span key={color} className="size-5 rounded-full border border-background shadow-sm" style={{ backgroundColor: color }} />)}
                      </span>
                      <span data-slot="palette-check" aria-hidden="true">✓</span>
                    </span>
                    <span className="flex flex-col gap-0.5 whitespace-normal"><span className="font-medium">{paletteOption.label}</span><span className="text-xs font-normal text-muted-foreground">{paletteOption.description}</span></span>
                  </span>
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>
          {errors.palette && <FieldError>{errors.palette}</FieldError>}
        </FieldSet>

        <Field data-invalid={!!errors.summary}>
          <FieldLabel htmlFor="brief-summary">{creativeApproach === "follow_idea" ? "Cuéntanos cómo la imaginas" : creativeApproach === "interpret_references" ? "¿Qué les gusta de esas referencias?" : "¿Qué debería inspirar el diseño?"}</FieldLabel>
          <FieldContent>
            <Textarea id="brief-summary" rows={5} maxLength={2000} placeholder="Cuéntanos sobre su personalidad, vestido, decoración, colores o elementos importantes." {...register("summary")} aria-invalid={!!errors.summary} />
            <FieldDescription>{summary.length}/2000</FieldDescription>
            {errors.summary && <FieldError>{errors.summary}</FieldError>}
          </FieldContent>
        </Field>

        {creativeApproach !== "novi_proposes" && <Field data-invalid={!!errors.references}>
          <FieldLabel htmlFor="brief-references">Referencias visuales</FieldLabel>
          <FieldContent>
            <Textarea id="brief-references" rows={3} placeholder={"Un enlace https por línea (opcional)"} {...register("references")} aria-invalid={!!errors.references} />
            {errors.references && <FieldError>Revisa que cada referencia sea un enlace https.</FieldError>}
          </FieldContent>
        </Field>}

        {creativeApproach === "interpret_references" && <Field data-invalid={!!errors.referenceNotes}>
          <FieldLabel htmlFor="brief-reference-notes">¿Qué les gusta de esas referencias?</FieldLabel>
          <Textarea id="brief-reference-notes" rows={3} maxLength={1200} placeholder="Por ejemplo: la composición, los colores o el ambiente; no necesariamente todo." {...register("referenceNotes")} />
        </Field>}

        <Field data-invalid={!!errors.avoidElements}>
          <FieldLabel htmlFor="brief-avoid">¿Qué deberíamos evitar?</FieldLabel>
          <Textarea id="brief-avoid" rows={3} maxLength={1200} placeholder="Colores, estilos, símbolos o recursos que no representan a la quinceañera." {...register("avoidElements")} />
        </Field>
      </FieldGroup>

      <OnboardingActionBar onBack={onBack} nextType="submit" nextDisabled={isSubmitting} />
    </form>
  );
}

export function BriefScreen(props: BriefScreenProps) {
  if (props.eventType === "xv") return <XvBriefScreen {...props} />;
  return <LegacyBriefScreen {...props} />;
}

function LegacyBriefScreen({ initialAnswers, onCommit, onNext, onBack, eventType, className }: BriefScreenProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [briefPage, setBriefPage] = useState<0 | 1>(0);

  useEffect(() => { headingRef.current?.focus(); }, []);

  const { register, handleSubmit, watch, setValue } = useForm<Record<string, unknown>>({
    defaultValues: {
      summary: (initialAnswers.summary as string) ?? "",
      creativeReadiness: (initialAnswers.creativeReadiness as string) ?? "",
      visualPreferences: (initialAnswers.visualPreferences as string[]) ?? [],
      palette: (initialAnswers.palette as string[]) ?? [],
      typography: (initialAnswers.typography as string) ?? "",
      references: Array.isArray(initialAnswers.references) ? (initialAnswers.references as string[]).join("\n") : "",
      desiredElements: Array.isArray(initialAnswers.desiredElements) ? (initialAnswers.desiredElements as string[]).join(", ") : "",
      avoidElements: Array.isArray(initialAnswers.avoidElements) ? (initialAnswers.avoidElements as string[]).join(", ") : "",
      freeStyle: (initialAnswers.freeStyle as string) ?? "",
    },
  });

  const visualPreferences = (watch("visualPreferences") as string[]) ?? [];
  const palette = (watch("palette") as string[]) ?? [];
  const typography = String(watch("typography") ?? "");
  const summary = String(watch("summary") ?? "");
  const creativeReadiness = String(watch("creativeReadiness") ?? "");

  async function onSubmit(values: Record<string, unknown>) {
    const references = splitList(values.references, /\r?\n/);
    const desiredElements = splitList(values.desiredElements);
    const avoidElements = splitList(values.avoidElements);
    const candidate: Record<string, unknown> = {
      // The server always replaces this operational placeholder with a title
      // derived from the event type and protagonists.
      title: "Solicitud de invitación",
      summary: String(values.summary ?? "").trim(),
      ...(creativeReadiness ? { creativeReadiness } : {}),
      ...(visualPreferences.length ? { visualPreferences } : {}),
      ...(palette.length ? { palette } : {}),
      ...(typography ? { typography } : {}),
      ...(references.length ? { references } : {}),
      ...(desiredElements.length ? { desiredElements } : {}),
      ...(avoidElements.length ? { avoidElements } : {}),
      ...(String(values.freeStyle ?? "").trim() ? { freeStyle: String(values.freeStyle).trim() } : {}),
    };

    const parsed = ProjectBriefContentSchemaV2.safeParse(candidate);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    await commitAndAdvance({
      value: parsed.data as unknown as Record<string, unknown>,
      commit: onCommit,
      advance: onNext,
    });
  }

  function continueToDetails(values: Record<string, unknown>) {
    const core = ProjectBriefContentSchemaV2.safeParse({
      title: "Solicitud de invitación",
      summary: String(values.summary ?? "").trim(),
    });

    if (!core.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of core.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (key === "summary") nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setBriefPage(1);
  }

  function updateVisualPreferences(next: string[]) {
    if (next.length > V2_VISUAL_PREFERENCES_MAX) {
      setErrors((current) => ({ ...current, visualPreferences: `Puedes elegir hasta ${V2_VISUAL_PREFERENCES_MAX} estilos.` }));
      return;
    }
    setErrors((current) => ({ ...current, visualPreferences: "" }));
    setValue("visualPreferences", next, { shouldDirty: true });
  }

  return (
    <form onSubmit={handleSubmit(briefPage === 0 ? continueToDetails : onSubmit)} noValidate className={cn("flex flex-col gap-8", className)} data-testid="brief-screen">
      <header className="flex max-w-2xl flex-col gap-2">
        <div className="flex items-center justify-between text-sm">
          <p className="font-medium text-muted-foreground">La parte creativa</p>
          <p className="text-muted-foreground">{briefPage + 1} de 2</p>
        </div>
        <div className="grid grid-cols-2 gap-1.5" aria-label={`Brief creativo, etapa ${briefPage + 1} de 2`}>
          {[0, 1].map((page) => <span key={page} className={cn("h-1 rounded-full bg-border", page <= briefPage && "bg-foreground")} />)}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-medium focus:outline-none sm:text-3xl">
          {briefPage === 0 ? "¿Cómo quieres que se sienta tu invitación?" : "Afinemos los detalles"}
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          {briefPage === 0
            ? "No necesitas saber de diseño. Elige lo que se acerque a tu idea y nosotros lo convertiremos en una propuesta."
            : "Comparte tus referencias y cualquier detalle que nos ayude a hacerla más tuya."}
        </p>
      </header>

      {briefPage === 0 ? (
          <FieldGroup className="gap-8">
          {eventType === "xv" && (
            <FieldSet>
              <FieldLegend>¿Ya tienes una idea para tus XV?</FieldLegend>
              <FieldDescription>Elige el punto de partida que más se parece a tu situación.</FieldDescription>
              <ToggleGroup value={creativeReadiness ? [creativeReadiness] : []} onValueChange={(next) => setValue("creativeReadiness", next.at(-1) ?? "", { shouldDirty: true })} aria-label="Idea para tus XV" variant="outline" className="grid w-full gap-2 sm:grid-cols-3">
                <ToggleGroupItem value={CREATIVE_READINESS_OPTIONS[0]} className="h-auto min-h-16 whitespace-normal rounded-xl px-3 py-3">Tengo una idea clara</ToggleGroupItem>
                <ToggleGroupItem value={CREATIVE_READINESS_OPTIONS[1]} className="h-auto min-h-16 whitespace-normal rounded-xl px-3 py-3">Tengo algunas referencias</ToggleGroupItem>
                <ToggleGroupItem value={CREATIVE_READINESS_OPTIONS[2]} className="h-auto min-h-16 whitespace-normal rounded-xl px-3 py-3">Quiero ayuda de Novi</ToggleGroupItem>
              </ToggleGroup>
            </FieldSet>
          )}
          <div>
          <Field data-invalid={!!errors.summary}>
            <FieldLabel htmlFor="brief-summary">Describe tu idea en pocas palabras</FieldLabel>
            <FieldContent>
              <Textarea id="brief-summary" rows={3} maxLength={2000} placeholder="Ej. Una invitación elegante, cálida y muy personal" {...register("summary")} defaultValue={(initialAnswers.summary as string) ?? ""} aria-invalid={!!errors.summary} />
              <FieldDescription>{summary.length}/2000 · No tiene que ser una descripción perfecta.</FieldDescription>
              {errors.summary && <FieldError>Cuéntanos brevemente qué tienes en mente.</FieldError>}
            </FieldContent>
          </Field>
          </div>

          <FieldSet data-invalid={!!errors.visualPreferences}>
            <FieldLegend>Dirección visual</FieldLegend>
            <FieldDescription>Elige hasta 5 estilos. Cada tarjeta es una pequeña pista visual, no una decisión definitiva.</FieldDescription>
            <ToggleGroup value={visualPreferences} onValueChange={updateVisualPreferences} aria-label="Dirección visual" variant="outline" className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
              {STYLE_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <ToggleGroupItem key={option.value} value={option.value} className="h-auto min-h-36 flex-col items-start justify-between rounded-2xl p-4 text-left aria-pressed:border-foreground aria-pressed:bg-muted">
                    <span className="flex w-full items-center justify-between">
                      <Icon aria-hidden="true" />
                      <span className={cn("text-xs text-muted-foreground", option.sampleClassName)}>Aa</span>
                    </span>
                    <span className="flex flex-col gap-1 whitespace-normal">
                      <span>{option.label}</span>
                      <span className="text-xs font-normal text-muted-foreground">{option.description}</span>
                    </span>
                  </ToggleGroupItem>
                );
              })}
            </ToggleGroup>
            {errors.visualPreferences && <FieldError>{errors.visualPreferences}</FieldError>}
          </FieldSet>
        </FieldGroup>
      ) : (
        <FieldGroup className="gap-8">

        <FieldSet data-invalid={!!errors.palette}>
          <FieldLegend>Paleta de colores</FieldLegend>
          <FieldDescription>Elige los ambientes de color que más te gustan.</FieldDescription>
          <ToggleGroup value={palette} onValueChange={(next) => setValue("palette", next.slice(0, 5), { shouldDirty: true })} aria-label="Paleta de colores" variant="outline" className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            {PALETTE_TOKENS.map((option) => (
              <ToggleGroupItem key={option} value={option} className="h-auto min-h-16 justify-start rounded-xl px-3 py-3 aria-pressed:border-foreground aria-pressed:bg-muted">
                <span className="flex items-center gap-2">
                  <span className="flex -space-x-1" aria-hidden="true">
                    {PALETTE_OPTIONS[option].colors.map((color) => <span key={color} className="size-5 rounded-full border border-background shadow-sm" style={{ backgroundColor: color }} />)}
                  </span>
                  <span>{PALETTE_OPTIONS[option].label}</span>
                </span>
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {errors.palette && <FieldError>{errors.palette}</FieldError>}
        </FieldSet>

        <FieldSet data-invalid={!!errors.typography}>
          <FieldLegend>Estilo de letras</FieldLegend>
          <FieldDescription>No estás eligiendo una fuente definitiva; solo una dirección.</FieldDescription>
          <ToggleGroup value={typography ? [typography] : []} onValueChange={(next) => setValue("typography", next.at(-1) ?? "", { shouldDirty: true })} aria-label="Estilo de letras" variant="outline" className="grid w-full grid-cols-2 gap-2 sm:grid-cols-3">
            {TYPOGRAPHY_OPTIONS.map((option) => (
              <ToggleGroupItem key={option} value={option} className="h-12 rounded-xl aria-pressed:border-foreground aria-pressed:bg-muted">
                {TYPOGRAPHY_LABELS[option]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {errors.typography && <FieldError>{errors.typography}</FieldError>}
        </FieldSet>

        <Field data-invalid={!!errors.references}>
          <FieldLabel htmlFor="brief-references">Referencias que te inspiran</FieldLabel>
          <FieldContent>
            <Textarea id="brief-references" rows={3} placeholder={"Pega un enlace por línea\nhttps://pinterest.com/..."} {...register("references")} aria-invalid={!!errors.references} />
            <FieldDescription>Pueden ser tableros de Pinterest, invitaciones o imágenes. Máximo 5 enlaces seguros (https).</FieldDescription>
            {errors.references && <FieldError>Revisa que cada referencia sea un enlace https y esté en una línea separada.</FieldError>}
          </FieldContent>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={!!errors.desiredElements}>
            <FieldLabel htmlFor="brief-desired">¿Qué te gustaría incluir?</FieldLabel>
            <FieldContent>
              <Textarea id="brief-desired" rows={3} placeholder="Flores, ilustraciones, fotografías…" {...register("desiredElements")} aria-invalid={!!errors.desiredElements} />
              <FieldDescription>Separa cada idea con una coma.</FieldDescription>
              {errors.desiredElements && <FieldError>{errors.desiredElements}</FieldError>}
            </FieldContent>
          </Field>
          <Field data-invalid={!!errors.avoidElements}>
            <FieldLabel htmlFor="brief-avoid">¿Qué prefieres evitar?</FieldLabel>
            <FieldContent>
              <Textarea id="brief-avoid" rows={3} placeholder="Brillos, colores oscuros, animaciones…" {...register("avoidElements")} aria-invalid={!!errors.avoidElements} />
              <FieldDescription>También puedes decirnos qué colores no usar.</FieldDescription>
              {errors.avoidElements && <FieldError>{errors.avoidElements}</FieldError>}
            </FieldContent>
          </Field>
        </div>

        <Field data-invalid={!!errors.freeStyle}>
          <FieldLabel htmlFor="brief-freeStyle">¿Algo más que debamos saber?</FieldLabel>
          <FieldContent>
            <Textarea id="brief-freeStyle" rows={4} maxLength={2000} placeholder="Cuéntanos cualquier detalle importante o cuánta libertad creativa quieres darnos." {...register("freeStyle")} aria-invalid={!!errors.freeStyle} />
            <FieldDescription>Opcional. Este es el lugar para cualquier detalle que no encaje arriba.</FieldDescription>
            {errors.freeStyle && <FieldError>{errors.freeStyle}</FieldError>}
          </FieldContent>
        </Field>
        </FieldGroup>
      )}

      <OnboardingActionBar onBack={() => briefPage === 0 ? onBack() : setBriefPage(0)} nextType="submit" nextLabel={briefPage === 0 ? "Continuar con los detalles" : "Guardar y continuar"} />
    </form>
  );
}
