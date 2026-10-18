import type { InvitationConfig } from "@/lib/validation/invitation";

/**
 * Component-definition layer types (spec: component-definitions).
 *
 * Pure-data contract per ADR-0002 rule 1: this module exports only types and
 * the runtime CONTROL_TYPES vocabulary — no components, no functions. Template
 * definition data (src/invitations/legacy/templates/[id]/definitions.ts) imports these types and
 * flows through the registry entry untouched; the editor (PR-2) consumes it
 * generically from the registry with zero template-id literals.
 */

/** Runtime control vocabulary — data-only, serializable, includes `time` and `select`. */
export const CONTROL_TYPES = [
  "text",
  "textarea",
  "color",
  "date",
  "time",
  "toggle",
  "image",
  "select",
] as const;

export type ControlType = (typeof CONTROL_TYPES)[number];

// ── Field paths ───────────────────────────────────────────────────────────
// One-level dot paths into InvitationConfig object sections, derived from the
// schema type so a dead key fails `pnpm tsc` at the data declaration site.
// `-?` strips optionality modifiers (an indexed access over an optional prop
// would otherwise leak `undefined` into the union).

export type SectionObjectKey = {
  [K in keyof InvitationConfig]-?: NonNullable<InvitationConfig[K]> extends infer N
    ? N extends readonly unknown[]
      ? never
      : N extends object
        ? K
        : never
    : never;
}[keyof InvitationConfig];

type FieldPaths = {
  [K in keyof InvitationConfig]-?: NonNullable<InvitationConfig[K]> extends infer N
    ? N extends readonly unknown[]
      ? never
      : N extends object
        ? `${K}.${keyof N & string}`
        : never
    : never;
}[keyof InvitationConfig];

/**
 * Root-level scalar leaves the editor CAN write. Top-level scalars are
 * excluded from FieldPaths by design (updateSection shallow-merges OBJECT
 * sections only); musicUrl is the one root scalar a consuming template
 * exposes (editorial's `music` section — spec: schema-driven-editor).
 * `config_version` stays machine-managed (excluded).
 */
export type RootScalarPath = "musicUrl";

/** e.g. "event.date", "theme.fontFamily", "intro.story", or the bare root scalar "musicUrl". */
export type FieldPath = FieldPaths | RootScalarPath;

// ── Definition shapes ─────────────────────────────────────────────────────

export type FieldDefinition = {
  /** Dot path into InvitationConfig — also the updateSection write target (PR-2). */
  path: FieldPath;
  /** Exact Spanish label — e2e compatibility contract (do not reword). */
  label: string;
  control: ControlType;
  /** Commit semantics: "" → null iff true (PR-2 commitFieldValue); pinned vs schema isNullable(). */
  nullable: boolean;
  placeholder?: string;
  /** Character cap (string inputs). */
  maxLength?: number;
  /** Value cap (numeric/semantic max). */
  max?: number;
  /** Display-only cross-field default: target shows fallbackKey's value when null. */
  fallbackKey?: FieldPath;
  /** Literal display default (color swatches: "#111827"). */
  displayFallback?: string;
  /** String-enum variants for control:"select" (machinery-only in Opción A —
   *  zero field instances; per-section variants are Opción C, a follow-up). */
  options?: { label: string; value: string }[];
  /** Helper line rendered under the input. */
  help?: string;
  /** Publish-gate field (display metadata; publishableSchema owns the rule). */
  required?: boolean;
};

/**
 * One editor panel for a renderOrder section (or the `theme` pseudo-section).
 * `panel` is a discriminated union: ordinary sections list simple fields;
 * sections needing bespoke UI (gallery: Storage upload + reorder) declare a
 * `bespoke` slot resolved by the editor's BESPOKE_PANELS map (PR-2).
 */
export type ComponentDefinition<SectionId extends string = string> = {
  sectionId: SectionId | "theme";
  /** Exact Spanish panel title. */
  label: string;
  /** Tab grouping — the generator groups by tab.id first-appearance order. */
  tab: { id: string; label: string };
  panel:
    | { kind: "fields"; fields: FieldDefinition[] }
    | { kind: "bespoke"; bespokeId: string };
};
