import "server-only";

import { normalizeCapabilities, resolveXvRsvpMode } from "@/lib/onboarding/capabilities";
import { STORY_FIGURE_IDS, STORY_FIGURE_LIMIT, STORY_PHRASE_LENGTH, storyPhraseId, type StoryFigureId } from "@/lib/onboarding/storyFigures";
import type { AnswersTree } from "@/lib/onboarding/types";

export type RuntimeFactSource =
  | `form_answers.${string}`
  | "event.name"
  | "event.slug"
  | "event.type";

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
  guestInstructions?: RuntimeFact<string>;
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
  /** Only weddings: `templates/weddingRecipe` takes it to the document. */
  wedding?: RuntimeFact<{
    ceremony?: "religious" | "civil";
    story?: string;
    figures?: Array<{ id: StoryFigureId; text?: string }>;
    children?: "welcome" | "adults_only";
    giftRegistryUrl?: string;
  }>;
};

export type RuntimeFactsInput = {
  answers: AnswersTree;
  identity: { name: string; slug: string; type: string };
  capabilities: readonly string[];
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const RSVP_CONTACT_PATTERN = /^[+()\d\s-]+$/;
const DRESS_CODES = ["formal", "semi_formal", "smart_casual", "unspecified"] as const;
const GIFT_MODES = ["none", "cash_envelopes", "transfer", "external_registry", "novi_registry", "other"] as const;
const CEREMONY_TYPES = ["religious", "civil"] as const;
const CHILDREN_POLICIES = ["welcome", "adults_only"] as const;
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

/** Answers of a `color-choice` or a `picture-choice` field: the form joins every option chosen with "|". */
function enumValues<const T extends readonly string[]>(value: unknown, values: T): Array<T[number]> {
  if (typeof value !== "string") return [];
  return [...new Set(value.split("|"))].flatMap((item) => enumValue(item.trim(), values) ?? []);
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

function isWedding(answers: AnswersTree): boolean {
  return eventType(answers.type) === "wedding";
}

/** Older weddings only have a free note about the ceremony, so they keep one moment. */
function hasWeddingCeremony(answers: AnswersTree): boolean {
  return isWedding(answers) && enumValue(answers.ceremonyType, CEREMONY_TYPES) !== null;
}

function resolveApprovedMessage(answers: AnswersTree): RuntimeFact<string> {
  if (answers.type === "xv") {
    if (answers.xvTextMode !== "have_text" || answers.xvTextAdjustment !== "exact") {
      return { presence: "absent", reason: "not-approved" };
    }
    return stringFact(answers.xvWelcome, "form_answers.xvWelcome", 500);
  }
  return stringFact(answers.message, "form_answers.message", 1200);
}

function resolveGuestInstructions(answers: AnswersTree): RuntimeFact<string> {
  if (answers.type === "xv") {
    return stringFact(answers.xvGuestInstructions, "form_answers.xvGuestInstructions", 500);
  }
  const source = answers.additionalInfo !== undefined
    ? "form_answers.additionalInfo" as const
    : "form_answers.celebrationInfo" as const;
  return stringFact(answers.additionalInfo ?? answers.celebrationInfo, source, 500);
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
    if (hasWeddingCeremony(answers)) {
      addMoment({
        kind: "ceremony",
        time: answers.ceremonyTime,
        name: answers.ceremonyVenue,
        address: answers.ceremonyAddress,
        sourcePrefix: "ceremony",
      });
    }
    addMoment({ kind: isWedding(answers) ? "reception" : "event", time: answers.time, name: answers.location, address: answers.address, sourcePrefix: "event" });
  }

  if (moments.length > 0) return { presence: "present", value: moments, sources: [...new Set(sources)] };
  const supplied = [dateValue, answers.ceremonyTime, answers.receptionTime, answers.time].some((value) => value !== undefined);
  return { presence: "absent", reason: supplied ? "invalid" : "not-provided" };
}

function resolveReservedColors(answers: AnswersTree): RuntimeFacts["reservedColors"] {
  // Weddings use the same questions without the XV prefix.
  const key = isWedding(answers) ? "reservedColors" : "xvReservedColors";
  const decision = isWedding(answers) ? "hasReservedColors" : "xvHasReservedColors";
  if (answers[decision] === "no") return { presence: "absent", reason: "not-applicable" };
  if (answers[decision] !== "yes") return { presence: "absent", reason: "not-provided" };
  const tokens = enumValues(answers[key], RESERVED_COLORS);
  const other = text(answers[`${key}Other`], 120);
  if (!tokens.length && !other) {
    const supplied = answers[key] !== undefined || answers[`${key}Other`] !== undefined;
    return { presence: "absent", reason: supplied ? "invalid" : "not-provided" };
  }
  return {
    presence: "present",
    value: { tokens, ...(other ? { other } : {}) },
    sources: [
      `form_answers.${decision}`,
      ...(tokens.length ? [`form_answers.${key}` as const] : []),
      ...(other ? [`form_answers.${key}Other` as const] : []),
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
      : [
          { moment: "ceremony", value: answers.ceremonyMapsUrl, reachable: hasWeddingCeremony(answers), source: "form_answers.ceremonyMapsUrl" },
          { moment: isWedding(answers) ? "reception" : "event", value: answers.mapsUrl, reachable: true, source: "form_answers.mapsUrl" },
        ];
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

function resolveWedding(answers: AnswersTree, capabilities: ReadonlySet<string>): NonNullable<RuntimeFacts["wedding"]> {
  const ceremony = enumValue(answers.ceremonyType, CEREMONY_TYPES);
  const story = text(answers.coupleStory, 500);
  const figures = enumValues(answers.storyFigures, STORY_FIGURE_IDS).slice(0, STORY_FIGURE_LIMIT).map((id) => {
    const phrase = text(answers[storyPhraseId(id)], STORY_PHRASE_LENGTH);
    return { id, ...(phrase ? { text: phrase } : {}) };
  });
  const children = enumValue(answers.children, CHILDREN_POLICIES);
  const giftRegistryUrl = capabilities.has("gifts") && answers.gifts === "external_registry" ? httpsUrl(answers.giftRegistryUrl) : null;
  const value = {
    ...(ceremony ? { ceremony } : {}),
    ...(story ? { story } : {}),
    ...(figures.length ? { figures } : {}),
    ...(children ? { children } : {}),
    ...(giftRegistryUrl ? { giftRegistryUrl } : {}),
  };
  if (Object.keys(value).length === 0) return { presence: "absent", reason: "not-provided" };
  return {
    presence: "present",
    value,
    sources: [
      ...(ceremony ? ["form_answers.ceremonyType" as const] : []),
      ...(story ? ["form_answers.coupleStory" as const] : []),
      ...(figures.length ? ["form_answers.storyFigures" as const] : []),
      ...figures.flatMap(({ id, text: phrase }) => phrase ? [`form_answers.${storyPhraseId(id)}` as const] : []),
      ...(children ? ["form_answers.children" as const] : []),
      ...(giftRegistryUrl ? ["form_answers.giftRegistryUrl" as const] : []),
    ],
  };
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
  const normalizedType = eventType(typeAnswer ?? input.identity.type);
  /** Same question, one id per form: XV keeps its prefix, weddings use the plain name. */
  const answerId = (xvId: string, weddingId: string) => normalizedType === "wedding" ? weddingId : xvId;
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
        source: typeAnswer === undefined ? "event.type" : "form_answers.type",
      },
    },
    protagonists: stringFact(
      input.answers[protagonistKey],
      `form_answers.${protagonistKey}`,
      100,
    ),
    hosts: normalizedType === "xv" || capabilities.has("hosts")
      ? stringFact(input.answers.xvHosts ?? input.answers.hosts, input.answers.xvHosts !== undefined ? "form_answers.xvHosts" : "form_answers.hosts", 200)
      : { presence: "absent", reason: "not-applicable" },
    approvedMessage: resolveApprovedMessage(input.answers),
    guestInstructions: resolveGuestInstructions(input.answers),
    moments: resolveMoments(input.answers),
    reservedColors: resolveReservedColors(input.answers),
    mapsCandidates: resolveMapsCandidates(input.answers),
  };

  if (normalizedType === "wedding") facts.wedding = resolveWedding(input.answers, capabilities);

  if (capabilities.has("dress_code")) {
    const code = enumValue(input.answers.xvDressCode ?? input.answers.dressCode, DRESS_CODES);
    const notesId = answerId("xvDressCodeNotes", "dressCodeNotes");
    const notes = text(input.answers[notesId], 200);
    const raw = input.answers.xvDressCode ?? input.answers.dressCode;
    facts.dressCode = code
      ? {
          presence: "present",
          value: { code, ...(notes ? { notes } : {}) },
          sources: [
            input.answers.xvDressCode !== undefined ? "form_answers.xvDressCode" : "form_answers.dressCode",
            ...(notes ? [`form_answers.${notesId}` as const] : []),
          ],
        }
      : { presence: "absent", reason: raw === undefined ? "not-provided" : "invalid" };
  }

  if (capabilities.has("gifts")) {
    const raw = input.answers.xvGifts ?? input.answers.gifts;
    const mode = enumValue(raw, GIFT_MODES);
    const detailsId = answerId("xvGiftDetails", "giftDetails");
    const details = text(input.answers[detailsId], 500);
    facts.gifts = raw === "undecided"
      ? { presence: "absent", reason: "not-provided" }
      : mode
      ? {
          presence: "present",
          value: { mode, ...(details ? { details } : {}) },
          sources: [
            input.answers.xvGifts !== undefined ? "form_answers.xvGifts" : "form_answers.gifts",
            ...(details ? [`form_answers.${detailsId}` as const] : []),
          ],
        }
      : { presence: "absent", reason: raw === undefined ? "not-provided" : "invalid" };
  }

  // The team can still turn off the confirmation of a wedding by hand.
  const acceptsRsvp = normalizedType === "xv" || (normalizedType === "wedding" && input.answers.rsvp !== false);
  const rsvpMode = acceptsRsvp ? resolveXvRsvpMode([...capabilities]) : null;
  if (rsvpMode === "whatsapp") {
    const phoneId = answerId("xvRsvpPhone", "rsvpPhone");
    const deadlineId = answerId("xvRsvpDeadline", "rsvpDeadline");
    const active = text(input.answers[phoneId], 100);
    const legacy = normalizedType === "xv" ? text(input.answers.xvRsvpContact, 100) : null;
    const contact = active ?? legacy;
    const deadlineAnswer = input.answers[deadlineId];
    const deadline = validDate(deadlineAnswer) ? deadlineAnswer : null;
    const rawContact = input.answers[phoneId] ?? input.answers.xvRsvpContact;
    facts.rsvpCandidate = contact && RSVP_CONTACT_PATTERN.test(contact)
      ? {
          presence: "present",
          value: { channel: "whatsapp", contact, ...(deadline ? { deadline } : {}) },
          sources: [
            active ? `form_answers.${phoneId}` as const : "form_answers.xvRsvpContact",
            ...(deadline ? [`form_answers.${deadlineId}` as const] : []),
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
  } else if (capabilities.has("music") && normalizedType === "wedding" && text(input.answers.musicInfo, 500)) {
    // The form only asks for a song when music was bought, so naming one is the request.
    facts.music = { presence: "present", value: { requested: true, eligible: true }, sources: ["form_answers.musicInfo"] };
  } else if (capabilities.has("music")) {
    facts.music = { presence: "absent", reason: "not-provided" };
  }

  return facts;
}
