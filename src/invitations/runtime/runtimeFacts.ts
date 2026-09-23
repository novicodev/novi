import "server-only";

import { normalizeCapabilities, resolveXvRsvpMode } from "@/lib/onboarding/capabilities";
import type { AnswersTree } from "@/lib/onboarding/types";
import type { InvitationConfig } from "@/lib/validation/invitation";

export type RuntimeFactSource =
  | `form_answers.${string}`
  | `invitation_config.${string}`
  | "event.name"
  | "event.slug";

export type RuntimeFact<T> =
  | { presence: "present"; value: T; sources: RuntimeFactSource[] }
  | { presence: "absent"; reason: "not-provided" | "not-approved" | "not-applicable" | "invalid" };

export type RuntimeMoment = {
  kind: "ceremony" | "reception" | "event";
  date: string;
  time: string;
  venue: { name: string; address: string };
};

export type RuntimeFacts = {
  event: {
    name: { value: string; source: "event.name" };
    slug: { value: string; source: "event.slug" };
    type: { value: "xv" | "wedding" | "birthday" | "other"; source: RuntimeFactSource };
  };
  protagonists: RuntimeFact<string>;
  hosts: RuntimeFact<string>;
  approvedMessage: RuntimeFact<string>;
  moments: RuntimeFact<RuntimeMoment[]>;
  reservedColors: RuntimeFact<{
    tokens: Array<"white" | "gold" | "pink" | "black" | "red" | "blue">;
    other?: string;
  }>;
  mapsCandidates: RuntimeFact<Array<{ moment: RuntimeMoment["kind"]; url: string }>>;
  dressCode?: RuntimeFact<{ code: "formal" | "semi_formal" | "smart_casual" | "unspecified"; notes?: string }>;
  gifts?: RuntimeFact<{
    mode: "none" | "cash_envelopes" | "transfer" | "external_registry" | "novi_registry" | "other";
    details?: string;
  }>;
  rsvpCandidate?: RuntimeFact<{ channel: "whatsapp"; contact: string; deadline?: string }>;
  music?: RuntimeFact<{ requested: boolean; eligible: boolean }>;
};

type RuntimeFactsInput = {
  answers: AnswersTree;
  config: InvitationConfig;
  identity: { name: string; slug: string };
  capabilities: readonly string[];
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const RSVP_CONTACT_PATTERN = /^[+()\d\s-]+$/;
const DRESS_CODES = ["formal", "semi_formal", "smart_casual", "unspecified"] as const;
const GIFT_MODES = ["none", "cash_envelopes", "transfer", "external_registry", "novi_registry", "other"] as const;
const RESERVED_COLORS = ["white", "gold", "pink", "black", "red", "blue"] as const;

function text(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength || /[<>]/.test(normalized)) return null;
  return normalized;
}

function stringFact(value: unknown, source: RuntimeFactSource, maxLength: number): RuntimeFact<string> {
  const normalized = text(value, maxLength);
  if (normalized) return { presence: "present", value: normalized, sources: [source] };
  return {
    presence: "absent",
    reason: typeof value === "string" && value.trim() ? "invalid" : "not-provided",
  };
}

function enumValue<const T extends readonly string[]>(value: unknown, values: T): T[number] | null {
  return typeof value === "string" && values.includes(value as T[number]) ? value as T[number] : null;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || /[<>]/.test(value)) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function eventType(value: unknown): "xv" | "wedding" | "birthday" | "other" {
  if (value === "xv") return "xv";
  if (value === "boda" || value === "wedding") return "wedding";
  if (value === "cumpleanos" || value === "birthday") return "birthday";
  return "other";
}

function projectedFact(input: {
  answer: unknown;
  answerSource: RuntimeFactSource;
  projection: unknown;
  projectionSource: RuntimeFactSource;
  maxLength: number;
}): RuntimeFact<string> {
  const answer = text(input.answer, input.maxLength);
  if (!answer) return stringFact(input.answer, input.answerSource, input.maxLength);
  const projection = text(input.projection, input.maxLength);
  return {
    presence: "present",
    value: projection ?? answer,
    sources: projection
      ? [input.answerSource, input.projectionSource]
      : [input.answerSource],
  };
}

function resolveApprovedMessage(answers: AnswersTree, config: InvitationConfig): RuntimeFact<string> {
  if (answers.type === "xv") {
    if (answers.xvTextMode !== "have_text" || answers.xvTextAdjustment !== "exact") {
      return { presence: "absent", reason: "not-approved" };
    }
    return projectedFact({
      answer: answers.xvWelcome,
      answerSource: "form_answers.xvWelcome",
      projection: config.hero.subtitle,
      projectionSource: "invitation_config.hero.subtitle",
      maxLength: 500,
    });
  }
  return projectedFact({
    answer: answers.message,
    answerSource: "form_answers.message",
    projection: config.intro?.story,
    projectionSource: "invitation_config.intro.story",
    maxLength: 1200,
  });
}

function resolveMoments(answers: AnswersTree): RuntimeFact<RuntimeMoment[]> {
  const dateValue = answers.type === "xv" ? answers.xvDate : answers.date;
  const date = validDate(dateValue) ? dateValue : null;
  const moments: RuntimeMoment[] = [];
  const sources: RuntimeFactSource[] = [];

  const addMoment = (input: {
    kind: RuntimeMoment["kind"];
    time: unknown;
    name: unknown;
    address: unknown;
    sourcePrefix: "ceremony" | "reception" | "event";
  }) => {
    const time = typeof input.time === "string" && TIME_PATTERN.test(input.time) ? input.time : null;
    const name = text(input.name, 200);
    const address = text(input.address, 200);
    if (!date || !time || !name || !address || moments.length >= 3) return;
    moments.push({ kind: input.kind, date, time, venue: { name, address } });
    const timeField = input.sourcePrefix === "event" ? "time" : `${input.sourcePrefix}Time`;
    sources.push(
      `form_answers.${answers.type === "xv" ? "xvDate" : "date"}`,
      `form_answers.${timeField}`,
      `form_answers.${input.sourcePrefix === "event" ? "location" : `${input.sourcePrefix}Venue`}`,
      `form_answers.${input.sourcePrefix === "event" ? "address" : `${input.sourcePrefix}Address`}`,
    );
  };

  if (answers.type === "xv") {
    if (answers.hasReligiousCeremony === "yes") {
      addMoment({
        kind: "ceremony",
        time: answers.ceremonyTime,
        name: answers.ceremonyVenue,
        address: answers.ceremonyAddress,
        sourcePrefix: "ceremony",
      });
    }
    addMoment({
      kind: "reception",
      time: answers.receptionTime,
      name: answers.receptionVenue,
      address: answers.receptionAddress,
      sourcePrefix: "reception",
    });
  } else {
    addMoment({ kind: "event", time: answers.time, name: answers.location, address: answers.address, sourcePrefix: "event" });
  }

  if (moments.length > 0) return { presence: "present", value: moments, sources: [...new Set(sources)] };
  const supplied = [dateValue, answers.ceremonyTime, answers.receptionTime, answers.time].some((value) => value !== undefined);
  return { presence: "absent", reason: supplied ? "invalid" : "not-provided" };
}

function resolveReservedColors(answers: AnswersTree): RuntimeFacts["reservedColors"] {
  if (answers.xvHasReservedColors === "no") return { presence: "absent", reason: "not-applicable" };
  if (answers.xvHasReservedColors !== "yes") return { presence: "absent", reason: "not-provided" };
  const selected = enumValue(answers.xvReservedColors, RESERVED_COLORS);
  const other = text(answers.xvReservedColorsOther, 120);
  if (!selected && !other) {
    const supplied = answers.xvReservedColors !== undefined || answers.xvReservedColorsOther !== undefined;
    return { presence: "absent", reason: supplied ? "invalid" : "not-provided" };
  }
  return {
    presence: "present",
    value: { tokens: selected ? [selected] : [], ...(other ? { other } : {}) },
    sources: [
      "form_answers.xvHasReservedColors",
      ...(selected ? ["form_answers.xvReservedColors" as const] : []),
      ...(other ? ["form_answers.xvReservedColorsOther" as const] : []),
    ],
  };
}

function resolveMapsCandidates(answers: AnswersTree): RuntimeFacts["mapsCandidates"] {
  const inputs: Array<{ moment: RuntimeMoment["kind"]; value: unknown; reachable: boolean; source: RuntimeFactSource }> =
    answers.type === "xv"
      ? [
          { moment: "ceremony", value: answers.ceremonyMapsUrl, reachable: answers.hasReligiousCeremony === "yes", source: "form_answers.ceremonyMapsUrl" },
          { moment: "reception", value: answers.receptionMapsUrl, reachable: true, source: "form_answers.receptionMapsUrl" },
        ]
      : [{ moment: "event", value: answers.mapsUrl, reachable: true, source: "form_answers.mapsUrl" }];
  const candidates: Array<{ moment: RuntimeMoment["kind"]; url: string }> = [];
  const sources: RuntimeFactSource[] = [];
  let invalid = false;
  for (const input of inputs) {
    if (!input.reachable || input.value === undefined || input.value === "") continue;
    const url = httpsUrl(input.value);
    if (!url) {
      invalid = true;
      continue;
    }
    candidates.push({ moment: input.moment, url });
    sources.push(input.source);
  }
  if (candidates.length > 0) return { presence: "present", value: candidates, sources };
  return { presence: "absent", reason: invalid ? "invalid" : "not-provided" };
}

/**
 * Build the private, server-owned factual projection consumed by runtime
 * builders. Callers pass the already corrected/reachability-filtered answers;
 * this adapter still fails closed for stale branch values and unsafe legacy
 * rows so raw answers never become a runtime contract by accident.
 */
export function resolveRuntimeFacts(input: RuntimeFactsInput): RuntimeFacts {
  const capabilities = new Set(normalizeCapabilities(input.capabilities));
  const typeAnswer = input.answers.type;
  const normalizedType = eventType(typeAnswer ?? input.config.event.type);
  const protagonistKey = normalizedType === "xv"
    ? "xvDisplayName"
    : normalizedType === "wedding"
      ? "coupleNames"
      : "celebrant";
  const facts: RuntimeFacts = {
    event: {
      name: { value: input.identity.name, source: "event.name" },
      slug: { value: input.identity.slug, source: "event.slug" },
      type: {
        value: normalizedType,
        source: typeAnswer === undefined ? "invitation_config.event.type" : "form_answers.type",
      },
    },
    protagonists: projectedFact({
      answer: input.answers[protagonistKey],
      answerSource: `form_answers.${protagonistKey}`,
      projection: input.config.event.protagonists,
      projectionSource: "invitation_config.event.protagonists",
      maxLength: 100,
    }),
    hosts: stringFact(input.answers.xvHosts ?? input.answers.hosts, input.answers.xvHosts !== undefined ? "form_answers.xvHosts" : "form_answers.hosts", 200),
    approvedMessage: resolveApprovedMessage(input.answers, input.config),
    moments: resolveMoments(input.answers),
    reservedColors: resolveReservedColors(input.answers),
    mapsCandidates: resolveMapsCandidates(input.answers),
  };

  if (capabilities.has("dress_code")) {
    const code = enumValue(input.answers.xvDressCode ?? input.answers.dressCode, DRESS_CODES);
    const notes = text(input.answers.xvDressCodeNotes, 200);
    const raw = input.answers.xvDressCode ?? input.answers.dressCode;
    facts.dressCode = code
      ? {
          presence: "present",
          value: { code, ...(notes ? { notes } : {}) },
          sources: [
            input.answers.xvDressCode !== undefined ? "form_answers.xvDressCode" : "form_answers.dressCode",
            ...(notes ? ["form_answers.xvDressCodeNotes" as const] : []),
          ],
        }
      : { presence: "absent", reason: raw === undefined ? "not-provided" : "invalid" };
  }

  if (capabilities.has("gifts")) {
    const raw = input.answers.xvGifts ?? input.answers.gifts;
    const mode = enumValue(raw, GIFT_MODES);
    const details = text(input.answers.xvGiftDetails, 500);
    facts.gifts = raw === "undecided"
      ? { presence: "absent", reason: "not-provided" }
      : mode
      ? {
          presence: "present",
          value: { mode, ...(details ? { details } : {}) },
          sources: [
            input.answers.xvGifts !== undefined ? "form_answers.xvGifts" : "form_answers.gifts",
            ...(details ? ["form_answers.xvGiftDetails" as const] : []),
          ],
        }
      : { presence: "absent", reason: raw === undefined ? "not-provided" : "invalid" };
  }

  const rsvpMode = normalizedType === "xv" ? resolveXvRsvpMode([...capabilities]) : null;
  if (rsvpMode === "whatsapp") {
    const active = text(input.answers.xvRsvpPhone, 100);
    const legacy = text(input.answers.xvRsvpContact, 100);
    const contact = active ?? legacy;
    const deadline = validDate(input.answers.xvRsvpDeadline) ? input.answers.xvRsvpDeadline : null;
    const rawContact = input.answers.xvRsvpPhone ?? input.answers.xvRsvpContact;
    facts.rsvpCandidate = contact && RSVP_CONTACT_PATTERN.test(contact)
      ? {
          presence: "present",
          value: { channel: "whatsapp", contact, ...(deadline ? { deadline } : {}) },
          sources: [
            active ? "form_answers.xvRsvpPhone" : "form_answers.xvRsvpContact",
            ...(deadline ? ["form_answers.xvRsvpDeadline" as const] : []),
          ],
        }
      : {
          presence: "absent",
          reason: rawContact === undefined || rawContact === "" ? "not-provided" : "invalid",
        };
  }

  if (capabilities.has("music") && typeof input.answers.xvWantsMusic === "boolean") {
    const reference = text(input.answers.xvMusicInfo, 500);
    facts.music = {
      presence: "present",
      value: { requested: input.answers.xvWantsMusic, eligible: input.answers.xvWantsMusic && reference !== null },
      sources: [
        "form_answers.xvWantsMusic",
        ...(reference ? ["form_answers.xvMusicInfo" as const] : []),
      ],
    };
  } else if (capabilities.has("music")) {
    facts.music = { presence: "absent", reason: "not-provided" };
  }

  return facts;
}
