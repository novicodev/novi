import "server-only";

import { z } from "zod";
import {
  COMMERCIAL_BEHAVIOR_CAPABILITY_IDS,
  COMMERCIAL_ENTITLEMENT_IDS,
  type ResolvedCommercialAccess,
} from "@/lib/commercial/entitlements";
import type { AnswersTree } from "@/lib/onboarding/types";
import { validateSlug } from "@/lib/slug";
import {
  InvitationConfigV1DraftSchema,
  type CapabilityConfig,
  type ContentConfig,
  type InvitationConfigV1Draft,
  type PublicFactsConfig,
} from "./invitationConfigV1";
import { isSharedRuntimeCapabilitySupportedByLayout } from "./layouts/catalog";
import { deriveContentProfile } from "./composition/contentProfile";
import { isCompositionCompatible, resolveCompositionPlan } from "./composition/catalog";
import {
  resolveDesignConfig,
  type DesignConfigBrief,
} from "./resolveDesignConfig";
import { resolveRuntimeFacts, type RuntimeFacts } from "./runtimeFacts";
import { fingerprintRuntimeSource } from "./sourceFingerprint";
import { resolveWhatsAppRsvpPayload } from "./whatsappRsvp";
import type { SharedRuntimeDraftAsset, SharedRuntimeLayoutKey } from "./types";

export type CompilerSource = "facts" | "brief" | "entitlements" | "assets" | "output";

export type CompilerError = {
  source: CompilerSource;
  code:
    | "INVALID_SOURCE"
    | "MISSING_REQUIRED_FACT"
    | "UNSUPPORTED_BRIEF"
    | "INVALID_BRIEF"
    | "INVALID_ENTITLEMENTS"
    | "INVALID_CAPABILITY_PAYLOAD"
    | "UNSUPPORTED_LAYOUT_CAPABILITY"
    | "INVALID_ASSET"
    | "CROSS_PROJECT_ASSET"
    | "INVALID_OUTPUT";
  message: string;
  path?: Array<string | number>;
};

export type CompilerResult<T> =
  | { ok: true; data: T }
  | { ok: false; errors: CompilerError[] };

export type CapabilityPayloadCandidates = {
  countdown?: { target: "event-start" };
  guestPersonalization?: { source: "invitation-token" };
};

export type SemanticRuntimeAsset = {
  assetId: string;
  projectId: string;
  purpose: "invitation" | "reference" | null;
  usageConsentAt: string | null;
  intent: "hero" | "gallery" | "decoration";
  alt: string;
  order: number;
};

export type CompileInvitationConfigV1Input = {
  projectId: string;
  factsRevision: number;
  correctedAnswers: AnswersTree;
  event: {
    name: string;
    slug: string;
    type: string;
    timeZone: "America/Bogota";
  };
  brief: DesignConfigBrief;
  commercialAccess: ResolvedCommercialAccess;
  capabilityPayloads: CapabilityPayloadCandidates;
  assets: readonly SemanticRuntimeAsset[];
  capturedAt: string;
};

const CapabilityPayloadCandidatesSchema = z
  .object({
    countdown: z.object({ target: z.literal("event-start") }).strict().optional(),
    guestPersonalization: z
      .object({ source: z.literal("invitation-token") })
      .strict()
      .optional(),
  })
  .strict();

const SemanticRuntimeAssetSchema = z
  .object({
    assetId: z.uuid(),
    projectId: z.uuid(),
    purpose: z.enum(["invitation", "reference"]).nullable(),
    usageConsentAt: z.iso.datetime({ offset: true }).nullable(),
    intent: z.enum(["hero", "gallery", "decoration"]),
    alt: z.string().trim().min(1).max(300).refine((value) => !/[<>]/.test(value)),
    order: z.number().int().nonnegative().max(23),
  })
  .strict();

const knownEntitlements = new Set<string>(COMMERCIAL_ENTITLEMENT_IDS);
const knownBehaviorCapabilities = new Set<string>(COMMERCIAL_BEHAVIOR_CAPABILITY_IDS);

function error(
  source: CompilerSource,
  code: CompilerError["code"],
  message: string,
  path?: Array<string | number>,
): { ok: false; errors: CompilerError[] } {
  return { ok: false, errors: [{ source, code, message, ...(path ? { path } : {}) }] };
}

function validCanonicalText(value: string, maxLength: number): boolean {
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maxLength && !/[<>]/.test(normalized);
}

function serializablePath(path: PropertyKey[]): Array<string | number> {
  return path.map((segment) => typeof segment === "symbol" ? segment.toString() : segment);
}

function resolveGoogleMapsLink(value: string): { provider: "google-maps"; href: string } | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const supported = url.hostname === "maps.google.com"
      || ((url.hostname === "google.com" || url.hostname === "www.google.com")
        && (url.pathname === "/maps" || url.pathname.startsWith("/maps/")));
    return supported ? { provider: "google-maps", href: url.toString() } : null;
  } catch {
    return null;
  }
}

export function resolveContentConfigV1(input: {
  facts: RuntimeFacts;
  timeZone: "America/Bogota";
}): CompilerResult<{ publicFacts: PublicFactsConfig; content: ContentConfig }> {
  const { facts } = input;
  if (!validCanonicalText(facts.event.name.value, 120)) {
    return error("facts", "INVALID_SOURCE", "El nombre canónico del evento es inválido.", ["event", "name"]);
  }
  if (facts.protagonists.presence !== "present") {
    return error("facts", "MISSING_REQUIRED_FACT", "Falta un protagonista confirmado.", ["protagonists"]);
  }
  if (facts.moments.presence !== "present" || facts.moments.value.length === 0) {
    return error("facts", "MISSING_REQUIRED_FACT", "Falta un momento confirmado del evento.", ["moments"]);
  }

  const primaryMoment = facts.moments.value[0];
  const startsAt = `${primaryMoment.date}T${primaryMoment.time}:00-05:00`;
  const paragraphs = facts.approvedMessage.presence === "present"
    ? [facts.approvedMessage.value]
    : [];
  const mapsByMoment = new Map<string, { provider: "google-maps"; href: string }>();
  if (facts.mapsCandidates.presence === "present") {
    for (const candidate of facts.mapsCandidates.value) {
      const map = resolveGoogleMapsLink(candidate.url);
      if (map) mapsByMoment.set(candidate.moment, map);
    }
  }
  const details = {
    ...(facts.dressCode?.presence === "present" ? { dressCode: facts.dressCode.value } : {}),
    ...(facts.reservedColors.presence === "present" ? { reservedColors: facts.reservedColors.value } : {}),
    ...(facts.gifts?.presence === "present" ? { gifts: facts.gifts.value } : {}),
    ...(facts.guestInstructions?.presence === "present" ? { note: facts.guestInstructions.value } : {}),
  };

  return {
    ok: true,
    data: {
      publicFacts: {
        event: {
          slug: facts.event.slug.value,
          name: facts.event.name.value.trim(),
          type: facts.event.type.value,
          startsAt,
          timeZone: input.timeZone,
          venue: {
            name: primaryMoment.venue.name,
            address: primaryMoment.venue.address,
          },
        },
      },
      content: {
        hero: {
          title: facts.event.name.value.trim(),
          protagonist: facts.protagonists.value,
          ...(facts.hosts.presence === "present" ? { hosts: facts.hosts.value } : {}),
          venueLabel: primaryMoment.venue.name,
        },
        narrative: paragraphs.length ? {
          opening: { paragraphs, attribution: facts.protagonists.value },
        } : {},
        moments: facts.moments.value.map((moment) => ({
          ...moment,
          venue: {
            ...moment.venue,
            ...(mapsByMoment.has(moment.kind) ? { map: mapsByMoment.get(moment.kind)! } : {}),
          },
        })),
        details,
        footer: null,
      },
    },
  };
}

export function resolveCapabilityConfigV1(input: {
  commercialAccess: ResolvedCommercialAccess;
  payloads: CapabilityPayloadCandidates;
  whatsappRsvp?: ReturnType<typeof resolveWhatsAppRsvpPayload>;
  layoutKey?: SharedRuntimeLayoutKey;
  supportedCapabilities?: readonly string[];
}): CompilerResult<CapabilityConfig> {
  if (
    input.commercialAccess.issues.length > 0
    || input.commercialAccess.entitlements.some((value) => !knownEntitlements.has(value))
    || input.commercialAccess.behaviorCapabilities.some((value) => !knownBehaviorCapabilities.has(value))
  ) {
    return error(
      "entitlements",
      "INVALID_ENTITLEMENTS",
      "Los entitlements resueltos contienen vocabulario desconocido o una combinación inválida.",
    );
  }

  const payloads = CapabilityPayloadCandidatesSchema.safeParse(input.payloads);
  if (!payloads.success) {
    return {
      ok: false,
      errors: payloads.error.issues.map((issue) => ({
        source: "entitlements" as const,
        code: "INVALID_CAPABILITY_PAYLOAD" as const,
        message: issue.message,
        path: serializablePath(issue.path),
      })),
    };
  }

  const supports = (capability: "countdown" | "guest-personalization" | "rsvp-whatsapp") => input.supportedCapabilities
    ? input.supportedCapabilities.includes(capability)
    : Boolean(input.layoutKey && isSharedRuntimeCapabilitySupportedByLayout({ layoutKey: input.layoutKey, capability }));
  const config: CapabilityConfig = {};
  if (payloads.data.countdown) {
    if (!supports("countdown")) {
      return error(
        "entitlements",
        "UNSUPPORTED_LAYOUT_CAPABILITY",
        "El layout no soporta countdown.",
      );
    }
    config.countdown = { payload: payloads.data.countdown, fallback: "omit" };
  }

  const guestEntitled = input.commercialAccess.behaviorCapabilities.includes("guest-personalization");
  if (guestEntitled && payloads.data.guestPersonalization) {
    if (!supports("guest-personalization")) {
      return error(
        "entitlements",
        "UNSUPPORTED_LAYOUT_CAPABILITY",
        "El layout no soporta personalización de invitados.",
      );
    }
    config.guestPersonalization = {
      payload: payloads.data.guestPersonalization,
      fallback: "omit",
    };
  }

  const whatsappEntitled = input.commercialAccess.behaviorCapabilities.includes("rsvp-whatsapp");
  if (whatsappEntitled && input.whatsappRsvp) {
    if (!supports("rsvp-whatsapp")) {
      return error(
        "entitlements",
        "UNSUPPORTED_LAYOUT_CAPABILITY",
        "El layout no soporta confirmación por WhatsApp.",
      );
    }
    config.whatsappRsvp = {
      payload: {
        phone: input.whatsappRsvp.phone,
        message: input.whatsappRsvp.message,
        ...(input.whatsappRsvp.deadline ? { deadline: input.whatsappRsvp.deadline } : {}),
      },
      fallback: "omit",
    };
  }

  return { ok: true, data: config };
}

export function resolveSemanticRuntimeAssets(input: {
  projectId: string;
  assets: readonly SemanticRuntimeAsset[];
}): CompilerResult<{
  references: SharedRuntimeDraftAsset[];
  fingerprintSource: SemanticRuntimeAsset[];
}> {
  if (!z.uuid().safeParse(input.projectId).success) {
    return error("assets", "INVALID_SOURCE", "El proyecto de los assets es inválido.");
  }
  if (input.assets.length > 24) {
    return error("assets", "INVALID_ASSET", "La configuración excede el máximo de 24 assets.");
  }

  const parsed: SemanticRuntimeAsset[] = [];
  for (const [index, asset] of input.assets.entries()) {
    const result = SemanticRuntimeAssetSchema.safeParse(asset);
    if (!result.success) {
      return {
        ok: false,
        errors: result.error.issues.map((issue) => ({
          source: "assets" as const,
          code: "INVALID_ASSET" as const,
          message: issue.message,
          path: [index, ...serializablePath(issue.path)],
        })),
      };
    }
    if (result.data.projectId !== input.projectId) {
      return error(
        "assets",
        "CROSS_PROJECT_ASSET",
        "Un asset pertenece a otro proyecto.",
        [index, "projectId"],
      );
    }
    if (result.data.purpose !== "invitation" || result.data.usageConsentAt === null) {
      return error(
        "assets",
        "INVALID_ASSET",
        "Cada asset debe estar clasificado para invitación y tener consentimiento vigente.",
        [index],
      );
    }
    parsed.push(result.data);
  }

  const ids = new Set(parsed.map((asset) => asset.assetId));
  const orders = new Set(parsed.map((asset) => asset.order));
  const heroCount = parsed.filter((asset) => asset.intent === "hero").length;
  if (ids.size !== parsed.length || orders.size !== parsed.length || heroCount > 1) {
    return error(
      "assets",
      "INVALID_ASSET",
      "Los assets deben tener identidad y orden únicos, con máximo un hero.",
    );
  }

  const fingerprintSource = [...parsed].sort((left, right) =>
    left.order - right.order || left.assetId.localeCompare(right.assetId)
  );
  return {
    ok: true,
    data: {
      fingerprintSource,
      references: fingerprintSource.map((asset) => ({
        assetId: asset.assetId,
        role: asset.intent,
        alt: asset.alt,
      })),
    },
  };
}

/** Shared nonvisual source boundary, also used by authored release compilers. */
export function validateCanonicalRuntimeInput(
  input: Pick<CompileInvitationConfigV1Input, "projectId" | "factsRevision" | "event">,
): CompilerResult<null> {
  if (!z.uuid().safeParse(input.projectId).success) {
    return error("facts", "INVALID_SOURCE", "El proyecto es inválido.", ["projectId"]);
  }
  if (!Number.isInteger(input.factsRevision) || input.factsRevision < 1) {
    return error("facts", "INVALID_SOURCE", "La revisión factual es inválida.", ["factsRevision"]);
  }
  if (!validateSlug(input.event.slug).valid) {
    return error("facts", "INVALID_SOURCE", "El slug canónico del evento es inválido.", ["event", "slug"]);
  }
  if (input.event.timeZone !== "America/Bogota") {
    return error("facts", "INVALID_SOURCE", "La zona horaria no pertenece al catálogo de release.", ["event", "timeZone"]);
  }

  return { ok: true, data: null };
}

export function compileInvitationConfigV1(
  input: CompileInvitationConfigV1Input,
): CompilerResult<InvitationConfigV1Draft> {
  const sourceCheck = validateCanonicalRuntimeInput(input);
  if (!sourceCheck.ok) return sourceCheck;

  const facts = resolveRuntimeFacts({
    answers: input.correctedAnswers,
    identity: {
      name: input.event.name,
      slug: input.event.slug,
      type: input.event.type,
    },
    capabilities: input.commercialAccess.onboardingCapabilities,
  });
  const content = resolveContentConfigV1({ facts, timeZone: input.event.timeZone });
  if (!content.ok) return content;

  const design = resolveDesignConfig({ brief: input.brief });
  if (!design.ok) {
    return error(
      "brief",
      design.code,
      design.error,
    );
  }

  const capabilities = resolveCapabilityConfigV1({
    commercialAccess: input.commercialAccess,
    payloads: input.capabilityPayloads,
    whatsappRsvp: resolveWhatsAppRsvpPayload({
      candidate: facts.rsvpCandidate,
      eventName: facts.event.name.value,
    }),
    layoutKey: design.data.config.composition.layoutKey,
  });
  if (!capabilities.ok) return capabilities;

  const assets = resolveSemanticRuntimeAssets({
    projectId: input.projectId,
    assets: input.assets,
  });
  if (!assets.ok) return assets;

  const candidate = {
    schemaVersion: 1 as const,
    release: { implementationKey: "shared-runtime" as const, version: 1 as const },
    provenance: {
      source: "event-form-answers" as const,
      sourceRevision: input.factsRevision,
      capturedAt: input.capturedAt,
      sources: {
        facts: { fingerprint: fingerprintRuntimeSource(facts) },
        brief: {
          revision: input.brief.revision,
          fingerprint: fingerprintRuntimeSource(input.brief),
        },
        entitlements: {
          fingerprint: fingerprintRuntimeSource({
            commercialAccess: input.commercialAccess,
            payloads: input.capabilityPayloads,
          }),
        },
        assets: {
          count: assets.data.references.length,
          fingerprint: fingerprintRuntimeSource(assets.data.fingerprintSource),
        },
      },
    },
    publicFacts: content.data.publicFacts,
    content: content.data.content,
    design: design.data.config,
    capabilities: capabilities.data,
    assets: assets.data.references,
  };

  const parsed = InvitationConfigV1DraftSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        source: "output" as const,
        code: "INVALID_OUTPUT" as const,
        message: issue.message,
        path: serializablePath(issue.path),
      })),
    };
  }
  const profile = deriveContentProfile({
    content: parsed.data.content,
    capabilities: parsed.data.capabilities,
    assets: parsed.data.assets,
  });
  const plan = { key: parsed.data.design.composition.layoutKey, revision: 1 };
  if (!isCompositionCompatible({ plan, profile }) || (
    design.data.visualWorld && !resolveCompositionPlan({
      visualWorld: design.data.visualWorld,
      plan,
      profile,
    }).ok
  )) {
    return error("brief", "INVALID_BRIEF", "El mundo visual y la composición no usan una tupla aprobada.");
  }
  return { ok: true, data: parsed.data };
}
