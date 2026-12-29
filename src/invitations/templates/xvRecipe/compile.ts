import "server-only";
import type { z } from "zod";
import { resolveNoviRsvpCapability } from "@/invitations/kit/rsvp/contract";
import { resolveOrganizedTransport } from "@/lib/onboarding/transport";
import {
  resolveContentConfigV1,
  resolveCapabilityConfigV1,
  resolveSemanticRuntimeAssets,
  validateCanonicalRuntimeInput,
  type CompilerResult,
  type CanonicalRuntimeInput,
} from "@/invitations/runtime/compiler/canonical";
import { resolveRuntimeFacts } from "@/invitations/runtime/runtimeFacts";
import { fingerprintRuntimeSource } from "@/invitations/runtime/sourceFingerprint";
import { resolveWhatsAppRsvpPayload } from "@/invitations/runtime/whatsappRsvp";
import { XV_GALLERY_MAX } from "./schema";

type XvSettings = { revision: number; release: { implementationKey: string; version: 1 } };

type Facts = ReturnType<typeof resolveRuntimeFacts>;

export type XvTemplate<Settings extends XvSettings, Draft> = {
  /** Public name, used in operator-facing errors. */
  name: string;
  artwork: string;
  supportedCapabilities: Parameters<typeof resolveCapabilityConfigV1>[0]["supportedCapabilities"];
  schemas: { settings: z.ZodType<Settings>; draft: z.ZodType<Draft> };
  /** Confirmed answers that only another kind of event has, added to its content. */
  extraContent?: (facts: Facts) => Record<string, unknown>;
};

const missing = (message: string): CompilerResult<never> => ({ ok: false, errors: [{ source: "assets", code: "INVALID_ASSET", message, path: ["assets"] }] });

/** Every XV template compiles the same confirmed facts; only its exact schemas and look change. Weddings use it through `weddingRecipe`. */
export function compileXvTemplate<Settings extends XvSettings, Draft>(
  template: XvTemplate<Settings, Draft>,
  input: CanonicalRuntimeInput & { settings: Settings },
): CompilerResult<Draft> {
  const check = validateCanonicalRuntimeInput(input);
  if (!check.ok) return check;
  const settings = template.schemas.settings.safeParse(input.settings);
  if (!settings.success) return { ok: false, errors: [{ source: "output", code: "INVALID_OUTPUT", message: `Ajustes de ${template.name} incompatibles con la release.` }] };
  const unsupported = input.commercialAccess.behaviorCapabilities.filter((capability) => !template.supportedCapabilities.includes(capability));
  if (unsupported.length) return { ok: false, errors: [{ source: "entitlements", code: "UNSUPPORTED_LAYOUT_CAPABILITY", message: `Esta release no ejecuta los servicios contratados: ${unsupported.join(", ")}.` }] };
  const facts = resolveRuntimeFacts({ answers: input.correctedAnswers, identity: input.event, capabilities: input.commercialAccess.onboardingCapabilities });
  const content = resolveContentConfigV1({ facts, timeZone: input.event.timeZone });
  if (!content.ok) return content;
  const transport = resolveOrganizedTransport(input.correctedAnswers);
  if (!transport.ok) return { ok: false, errors: [{ source: "facts", code: "INVALID_SOURCE", message: "Completa el punto de encuentro, Google Maps y fecha/hora de salida del transporte.", path: ["transport"] }] };
  const contracted = (capability: "music" | "gallery") => input.commercialAccess.behaviorCapabilities.includes(capability);
  // A photo or a song outside the agreed scope never reaches the document.
  const media = input.assets.filter(({ intent }) => intent === "hero" || (intent === "gallery" && contracted("gallery")) || (intent === "audio" && contracted("music")));
  const photos = media.filter(({ intent }) => intent === "gallery").length;
  if (contracted("gallery") && !photos) return missing("La galería está contratada y no tiene fotos. En Archivos, elige «Galería» en las fotos del cliente.");
  if (photos > XV_GALLERY_MAX) return missing(`La galería muestra hasta ${XV_GALLERY_MAX} fotos y hay ${photos}. En Archivos, quita las que sobran.`);
  if (contracted("music") && !(input.music && media.some(({ intent }) => intent === "audio"))) return missing("La música está contratada y falta la canción. En Archivos, sube el audio y elige «Música».");
  const assets = resolveSemanticRuntimeAssets({ projectId: input.projectId, assets: media });
  if (!assets.ok) return assets;
  const capabilities = resolveCapabilityConfigV1({
    commercialAccess: input.commercialAccess,
    payloads: input.capabilityPayloads,
    whatsappRsvp: resolveWhatsAppRsvpPayload({ candidate: facts.rsvpCandidate, eventName: facts.event.name.value }),
    supportedCapabilities: template.supportedCapabilities,
  });
  if (!capabilities.ok) return capabilities;
  const { revision, release, ...design } = settings.data;
  const parsed = template.schemas.draft.safeParse({
    schemaVersion: 1,
    release,
    publicFacts: content.data.publicFacts,
    content: { ...content.data.content, ...(transport.data ? { transport: transport.data } : {}), ...template.extraContent?.(facts) },
    design: { ...design, artwork: template.artwork, sequence: content.data.content.moments.length === 2 ? "ceremonial" : "compact" },
    capabilities: {
      ...capabilities.data, ...resolveNoviRsvpCapability(input.commercialAccess),
      ...(contracted("music") ? { music: { payload: input.music, fallback: "omit" } } : {}),
    },
    assets: assets.data.references,
    provenance: {
      source: "event-form-answers", sourceRevision: input.factsRevision, capturedAt: input.capturedAt,
      sources: {
        facts: { fingerprint: fingerprintRuntimeSource({ facts, transport: transport.data ?? null }) },
        settings: { revision, fingerprint: fingerprintRuntimeSource(settings.data) },
        entitlements: { fingerprint: fingerprintRuntimeSource({ commercialAccess: input.commercialAccess, payloads: input.capabilityPayloads, ...(input.music ? { music: input.music } : {}) }) },
        assets: { count: assets.data.references.length, fingerprint: fingerprintRuntimeSource(assets.data.fingerprintSource) },
      },
    },
  });
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((issue) => ({ source: "output", code: "INVALID_OUTPUT", message: issue.message, path: issue.path.map(String) })) };
  return { ok: true, data: parsed.data };
}
