import type { InvitationConfig } from "@/lib/validation/invitation";
import type { AnswersTree } from "./types";
import { resolveXvRsvpMode } from "./capabilities";
import { sanitizeReachableAnswers } from "./graph";

/**
 * Pure answer transforms (R4, design D5, ADR-0008 invariants 2–3).
 *
 * - `answersToEventColumns`  → structured A columns (operational/indexable).
 * - `answersToInvitationConfig(answers, defaultConfig)` → derived C projection
 *   (renderer/editor only) with `updateSection` semantics. This is the ONLY
 *   writer of C from answers — the client never assembles config.
 * - `normalizeAnswers` → canonical persisted tree (`events.form_answers`):
 *   trimmed strings, empty answers dropped, booleans kept verbatim.
 * - `legacyToAnswers` → legacy draft `event` shape into the same canonical
 *   tree (transitional backward-compat path, D7).
 *
 * Ownership (D5): a field lives in exactly ONE canonical home (A column or B
 * `form_answers`); C holds only derived copies. Fields with no config home
 * (guestCount, hosts, dressCode, gifts…) are B-canonical and absent here.
 */

export type EventColumns = {
  type: string | null;
  celebrant: string | null;
  date: string | null;
  time: string | null;
  location: string | null;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

/**
 * Trim strings; drop empty-string answers; keep booleans verbatim. Accepts raw
 * form values (unknown leaves) — only string/boolean answers survive into the
 * canonical tree (AnswersTree's contract).
 */
export function normalizeAnswers(answers: Record<string, unknown>): AnswersTree {
  const out: AnswersTree = {};
  for (const [key, value] of Object.entries(answers)) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) out[key] = trimmed;
    } else if (typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Derive the structured `events` columns (group A) from the answers tree. */
export function answersToEventColumns(
  answers: AnswersTree,
  reachableFieldIds?: readonly string[],
): EventColumns {
  const effective = reachableFieldIds ? sanitizeReachableAnswers(answers, reachableFieldIds) : answers;
  const normalized = normalizeAnswers(effective);
  return {
    type: text(normalized.type),
    celebrant: text(normalized.xvDisplayName) ?? text(normalized.celebrant),
    date: (normalized.type === "first-communion" ? text(normalized.ceremonyDate) ?? text(normalized.receptionDate) : text(normalized.xvDate) ?? text(normalized.date)),
    time: (normalized.type === "first-communion" ? text(normalized.ceremonyTime) ?? text(normalized.receptionTime) : text(normalized.receptionTime) ?? text(normalized.time)),
    location: (normalized.type === "first-communion" ? text(normalized.ceremonyVenue) ?? text(normalized.receptionVenue) : text(normalized.receptionVenue) ?? text(normalized.location)),
  };
}

/**
 * Derive the render projection (C) by merging the answers over the template's
 * defaultConfig with `updateSection` semantics (shallow-merge per section).
 * Absent answers KEEP the template default; only answered fields overwrite.
 *
 * Precedence (design D5, one derived copy per C key):
 * - event.protagonists ← coupleNames ?? celebrant (boda-specific wins)
 * - event.description  ← ceremonyInfo ?? celebrationInfo ?? additionalInfo
 */
export function answersToInvitationConfig(
  answers: AnswersTree,
  defaultConfig: InvitationConfig,
  reachableFieldIds?: readonly string[],
  capabilities?: readonly string[],
): InvitationConfig {
  const effective = reachableFieldIds ? sanitizeReachableAnswers(answers, reachableFieldIds) : answers;
  const normalized = normalizeAnswers(effective);
  const config = structuredClone(defaultConfig) as unknown as Record<string, unknown>;

  const set = (path: string, value: string | boolean) => {
    const dot = path.indexOf(".");
    if (dot === -1) {
      config[path] = value;
      return;
    }
    const section = path.slice(0, dot);
    const key = path.slice(dot + 1);
    const current = config[section];
    if (Array.isArray(current)) {
      config[section] = value;
      return;
    }
    const sectionValue =
      current && typeof current === "object" ? (current as Record<string, unknown>) : {};
    sectionValue[key] = value;
    config[section] = sectionValue;
  };

  const protagonists = text(normalized.coupleNames) ?? text(normalized.xvDisplayName) ?? text(normalized.celebrant);
  const description =
    text(normalized.xvGuestInfo) ??
    text(normalized.ceremonyInfo) ??
    text(normalized.celebrationInfo) ??
    text(normalized.additionalInfo);

  const xvRsvpMode = normalized.type === "xv" && capabilities ? resolveXvRsvpMode(capabilities) : null;
  // A wedding shows the confirmation once it has somewhere to go, unless the team turned it off.
  const weddingRsvpMode = normalized.type === "boda" && normalized.rsvp !== false && capabilities ? resolveXvRsvpMode(capabilities) : null;
  const weddingRsvp = weddingRsvpMode === "novi" || (weddingRsvpMode === "whatsapp" && Boolean(normalized.rsvpPhone));
  const projections: Array<[string, string | boolean | null]> = [
    ["event.type", text(normalized.type)],
    ["event.protagonists", protagonists],
    ["event.date", text(normalized.xvDate) ?? text(normalized.date)],
    ["event.time", text(normalized.receptionTime) ?? text(normalized.time)],
    ["event.location", text(normalized.receptionVenue) ?? text(normalized.location)],
    ["location.name", text(normalized.receptionVenue) ?? text(normalized.location)],
    ["event.description", description],
    ["location.address", text(normalized.receptionAddress) ?? text(normalized.address)],
    ["location.mapsUrl", text(normalized.receptionMapsUrl) ?? text(normalized.mapsUrl)],
    ["intro.story", normalized.xvCopyMode === "exact" ? text(normalized.xvSourceText) : text(normalized.xvDedication) ?? text(normalized.message)],
    ["hero.subtitle", text(normalized.xvWelcome) ?? text(normalized.welcome)],
    ["rsvp.enabled", xvRsvpMode || weddingRsvp ? true : (bool(normalized.xvRsvp) ?? bool(normalized.rsvp))],
    ["rsvp.whatsappNumber", text(normalized.xvRsvpPhone) ?? (normalized.type === "boda" ? text(normalized.rsvpPhone) : null)],
    ["rsvp.deadline", text(normalized.xvRsvpDeadline) ?? text(normalized.rsvpDeadline)],
  ];

  for (const [path, value] of projections) {
    if (value === null) continue; // absent answer keeps the template default
    set(path, value);
  }
  if (normalized.type === "xv" && capabilities) {
    set("rsvp.channel", xvRsvpMode ?? "whatsapp");
    if (xvRsvpMode === "novi") set("rsvp.whatsappNumber", "");
  }
  if (weddingRsvp) {
    set("rsvp.channel", weddingRsvpMode!);
    if (weddingRsvpMode === "novi") set("rsvp.whatsappNumber", "");
  }

  return config as unknown as InvitationConfig;
}

/** Legacy draft `event` shape → canonical answers tree (transitional, D7). */
export function legacyToAnswers(event: {
  type: string;
  celebrant?: string;
  date?: string;
  time?: string;
  location?: string;
}): AnswersTree {
  return normalizeAnswers({
    type: event.type,
    celebrant: event.celebrant ?? "",
    date: event.date ?? "",
    time: event.time ?? "",
    location: event.location ?? "",
  });
}
