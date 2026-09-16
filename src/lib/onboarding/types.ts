/**
 * EventFormDefinition type vocabulary — the canonical declarative capture model
 * (event-onboarding, ADR-0008). Pure types + vocabulary constants; no logic.
 *
 * The wizard composes over this registry (base definition + per-type deltas),
 * `filterFormDefinition` narrows it by package capabilities, and the pure
 * transforms (`answersToEventColumns` / `answersToInvitationConfig`) consume
 * its answers. Groups C (resources) and D (visual preferences) are deferred
 * (Slice 4) and MUST NOT appear here.
 */

import type { ComponentType, SVGProps } from "react";

/** Valid event types — the same vocabulary the draft schema enum reuses (D1). */
export const EVENT_TYPES = ["boda", "xv", "cumpleanos", "otro"] as const;

export type EventType = (typeof EVENT_TYPES)[number];

/**
 * Capability ID vocabulary (D4 / package-catalog delta). Gate source for
 * `filterFormDefinition` — IDs outside this vocabulary are ignored
 * deterministically (never crash the form). `features` stays copy display.
 */
export const CAPABILITY_IDS = [
  "rsvp",
  "whatsappRsvp",
  "noviRsvp",
  "guestManagement",
  "giftRegistry",
  "hosts",
  "dress_code",
  "gifts",
  "photos",
  "music",
  "logo",
] as const;

export type CapabilityId = (typeof CAPABILITY_IDS)[number];

/** Form control vocabulary for onboarding answers (design D1). */
export const FORM_CONTROL_TYPES = [
  "text",
  "textarea",
  "date",
  "time",
  "select",
  "toggle",
  "segmented",
  "color-choice",
  "visual-choice",
] as const;

export type FormControlType = (typeof FORM_CONTROL_TYPES)[number];

/** Option metadata shared by textual selects and visual choice cards. */
export type FormFieldOption = {
  label: string;
  value: string;
  description?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  secondaryIcon?: ComponentType<SVGProps<SVGSVGElement>>;
  swatchClassName?: string;
  illustration?: boolean;
  capability?: CapabilityId;
};

/**
 * One declarative question. `id` is the stable answer key (persisted verbatim
 * into `events.form_answers`); `mapsTo` is the derived `InvitationConfig` path
 * (dot notation, `updateSection` semantics) that the pure transform projects —
 * the ONLY writer of C (ADR-0008 invariant 3). Fields without a config home
 * (guestCount, hosts, dressCode, gifts…) carry no `mapsTo` (B-canonical only).
 */
export type FormField = {
  id: string;
  label: string;
  control: FormControlType;
  options?: FormFieldOption[];
  /** Preserve old free-text answers when a field graduates to fixed choices. */
  allowLegacyValue?: boolean;
  /** UX requirement per section (client-side, `safeParse` at advance). The
   *  server schema stays permissive (D6) — hidden fields never block. */
  required?: boolean;
  placeholder?: string;
  help?: string;
  maxLength?: number;
  /** Visibility gate: the field renders ONLY when this capability is present
   *  in the selected package's `packages.capabilities` (D4). */
  capability?: CapabilityId;
  /** Answer-based visibility using the same declarative predicates as routing. */
  visibleWhen?: BranchPredicate;
  /** Derived config path — the transform's projection target (D5). */
  mapsTo?: string;
  /**
   * Id of a BASE field this DELTA field supersedes. When a definition carries
   * a field with `replaces`, the named base field is hidden from rendering
   * (`dropSupersededFields`) so only the delta-appropriate field is shown —
   * e.g. boda's `coupleNames` replaces base `celebrant` (both project to
   * `event.protagonists`; showing both would drift A.celebrant vs
   * C.protagonists, ADR-0008 invariant 5).
   */
  replaces?: string;
};

/** A wizard step's worth of related questions (one intent per screen). */
export type FormSection = {
  id: string;
  label: string;
  fields: FormField[];
};

export type BranchValue = string | boolean;
export type BranchPredicate =
  | { equals: { field: string; value: BranchValue } }
  | { in: { field: string; values: BranchValue[] } }
  | { all: BranchPredicate[] }
  | { any: BranchPredicate[] };

export type FormNode = { id: string; sectionId: string; terminal?: "revisar" };
export type FormEdge = {
  from: string;
  to: string;
  when?: BranchPredicate;
  priority: number;
};
export type NavigationGraph = {
  version: number;
  start: string;
  review: string;
  nodes: FormNode[];
  edges: FormEdge[];
};

export type RouteResult = {
  path: string[];
  current: string;
  next: string | null;
  previous: string | null;
  reachableFieldIds: string[];
  terminal: boolean;
};

/** A full declarative form: ordered sections of stable-id fields. */
export type EventFormDefinition = {
  sections: FormSection[];
  graph?: NavigationGraph;
};

/**
 * The client's answers tree: field id → answer. Strings for text-like inputs,
 * booleans for toggles. Persisted VERBATIM (normalized) into
 * `events.form_answers` — the canonical onboarding answers (ADR-0008).
 */
export type AnswersTree = Record<string, string | boolean>;
