import { resolveWhatsAppRsvpPayload } from "@/invitations/runtime/whatsappRsvp";
import "server-only";

import { z } from "zod";
import type { ResolvedCommercialAccess } from "@/lib/commercial/entitlements";
import { resolveNoviRsvpCapability } from "@/invitations/kit/rsvp/contract";
import {
  resolveCapabilityConfigV1,
  validateCanonicalRuntimeInput,
  type CapabilityPayloadCandidates,
  type CompilerResult,
} from "@/invitations/runtime/compiler/canonical";
import { fingerprintRuntimeSource } from "@/invitations/runtime/sourceFingerprint";
import { ContentConfigSchema } from "@/invitations/runtime/invitationConfigV1";
import { luzDeGraciaManifest } from "./manifest";
import { LuzDraftSchema, LuzProductionSettingsSchema, type LuzDraft, type LuzProductionSettings } from "./schema";

const plainText = (max: number) => z.string().trim().min(1).max(max).refine(
  (value) => !/[<>]/.test(value),
  "Expected meaningful plain text",
);
const date = z.string().date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const LuzMomentSourceSchema = z.object({
  date,
  time,
  venueName: plainText(200),
  /** Kept in the factual contract but never invented for display. */
  address: plainText(200).default("Dirección por confirmar"),
  map: ContentConfigSchema.shape.moments.element.shape.venue.shape.map,
}).strict();

const LuzFactsSourceSchema = z.object({
  protagonist: plainText(160),
  rsvpPhone: plainText(100).optional(),
  hosts: plainText(200).optional(),
  message: plainText(1200).optional(),
  ceremony: LuzMomentSourceSchema.optional(),
  reception: LuzMomentSourceSchema.optional(),
  note: plainText(500).optional(),
}).strict();

const LuzSourceSchema = z.object({
  projectId: z.uuid(),
  factsRevision: z.number().int().positive(),
  capturedAt: z.iso.datetime({ offset: true }),
  event: z.object({
    name: plainText(120),
    slug: z.string().min(3).max(60),
    type: z.enum(["otro", "other", "first-communion"]),
    timeZone: z.literal("America/Bogota"),
  }).strict(),
  facts: LuzFactsSourceSchema,
  settings: LuzProductionSettingsSchema,
}).strict();

/**
 * Synthetic source for #314. The generic onboarding tree has no First
 * Communion branch yet, so this compiler accepts an explicit, validated
 * factual projection; #313 owns the operational answer mapping.
 */
export type CompileLuzInput = z.infer<typeof LuzSourceSchema> & {
  commercialAccess: ResolvedCommercialAccess;
  capabilityPayloads: CapabilityPayloadCandidates;
};

function moment(kind: "ceremony" | "reception", value: z.infer<typeof LuzMomentSourceSchema>) {
  return {
    kind,
    date: value.date,
    time: value.time,
    venue: { name: value.venueName, address: value.address, ...(value.map ? { map: value.map } : {}) },
  };
}

export function compileLuz(input: CompileLuzInput): CompilerResult<LuzDraft> {
  const { commercialAccess, capabilityPayloads, ...sourceFields } = input;
  const source = LuzSourceSchema.safeParse(sourceFields);
  if (!source.success) {
    return {
      ok: false,
      errors: source.error.issues.map((issue) => ({
        source: "facts" as const,
        code: "INVALID_SOURCE" as const,
        message: issue.message,
        path: issue.path.map(String),
      })),
    };
  }

  const check = validateCanonicalRuntimeInput(source.data);
  if (!check.ok) return check;

  const capabilities = resolveCapabilityConfigV1({
    commercialAccess,
    whatsappRsvp: resolveWhatsAppRsvpPayload({ eventName: source.data.event.name, candidate: source.data.facts.rsvpPhone ? { presence: "present", value: { channel: "whatsapp", contact: source.data.facts.rsvpPhone }, sources: [] } : undefined }),
    payloads: capabilityPayloads,
    supportedCapabilities: luzDeGraciaManifest.supportedCapabilities,
  });
  if (!capabilities.ok) return capabilities;

  const { facts, event, settings } = source.data;
  if (facts.ceremony && facts.reception
    && `${facts.reception.date}T${facts.reception.time}` < `${facts.ceremony.date}T${facts.ceremony.time}`) {
    return { ok: false, errors: [{
      source: "facts", code: "INVALID_SOURCE",
      message: "Reception cannot begin before the ceremony.",
      path: ["facts", "reception"],
    }] };
  }
  const primary = facts.ceremony ?? facts.reception;
  if (!primary) return { ok: false, errors: [{ source: "facts", code: "INVALID_SOURCE", message: "At least one moment is required", path: ["facts"] }] };
  const moments = [
    ...(facts.ceremony ? [moment("ceremony", facts.ceremony)] : []),
    ...(facts.reception ? [moment("reception", facts.reception)] : []),
  ].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  const { revision, release, ...design } = settings;
  const parsed = LuzDraftSchema.safeParse({
    schemaVersion: 1,
    release,
    publicFacts: {
      event: {
        slug: event.slug,
        name: event.name,
        type: "first-communion",
        startsAt: `${primary.date}T${primary.time}:00-05:00`,
        timeZone: "America/Bogota",
        venue: {
          name: primary.venueName,
          address: primary.address,
        },
      },
    },
    content: {
      hero: {
        title: event.name,
        protagonist: facts.protagonist,
        ...(facts.hosts ? { hosts: facts.hosts } : {}),
        venueLabel: primary.venueName,
      },
      narrative: facts.message
        ? { opening: { paragraphs: [facts.message], attribution: facts.protagonist } }
        : {},
      moments,
      details: facts.note ? { note: facts.note } : {},
      footer: null,
    },
    design: {
      ...design,
      artwork: "luz-arco-v1",
      sequence: moments.length === 2 ? "ceremonial" : "compact",
    },
    capabilities: {
      ...capabilities.data,
      ...resolveNoviRsvpCapability(commercialAccess),
    },
    assets: [],
    provenance: {
      source: "event-form-answers",
      sourceRevision: source.data.factsRevision,
      capturedAt: source.data.capturedAt,
      sources: {
        facts: { fingerprint: fingerprintRuntimeSource(facts) },
        settings: { revision, fingerprint: fingerprintRuntimeSource(settings) },
        entitlements: {
          fingerprint: fingerprintRuntimeSource({
            commercialAccess,
            payloads: capabilityPayloads,
          }),
        },
        assets: { count: 0, fingerprint: fingerprintRuntimeSource([]) },
      },
    },
  });

  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        source: "output" as const,
        code: "INVALID_OUTPUT" as const,
        message: issue.message,
        path: issue.path.map(String),
      })),
    };
  }
  return { ok: true, data: parsed.data };
}

export type { LuzProductionSettings };
