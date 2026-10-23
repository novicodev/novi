import { resolveNoviRsvpCapability } from "@/invitations/kit/rsvp/contract";
import "server-only";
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
import { XvRomanticoDraftSchema, XvRomanticoProductionSettingsSchema, type XvRomanticoDraft, type XvRomanticoProductionSettings } from "./schema";
import { xvRomanticoManifest } from "./manifest";

/** Private confirmed recipe; assets remain a separate scoped source. */
export type CompileXvRomanticoInput = CanonicalRuntimeInput & { settings: XvRomanticoProductionSettings };

export function compileXvRomantico(input: CompileXvRomanticoInput): CompilerResult<XvRomanticoDraft> {
  const check = validateCanonicalRuntimeInput(input);
  if (!check.ok) return check;
  const settings = XvRomanticoProductionSettingsSchema.safeParse(input.settings);
  if (!settings.success) return { ok: false, errors: [{ source: "output", code: "INVALID_OUTPUT", message: "Ajustes de XV romántico incompatibles con la release." }] };
  const unsupported = input.commercialAccess.behaviorCapabilities.filter((capability) => !(xvRomanticoManifest.supportedCapabilities as readonly string[]).includes(capability));
  if (unsupported.length) return { ok: false, errors: [{ source: "entitlements", code: "UNSUPPORTED_LAYOUT_CAPABILITY", message: `Esta release no ejecuta los servicios contratados: ${unsupported.join(", ")}.` }] };
  const facts = resolveRuntimeFacts({ answers: input.correctedAnswers, identity: input.event, capabilities: input.commercialAccess.onboardingCapabilities });
  const content = resolveContentConfigV1({ facts, timeZone: input.event.timeZone });
  if (!content.ok) return content;
  const transport = resolveOrganizedTransport(input.correctedAnswers);
  if (!transport.ok) return { ok: false, errors: [{ source: "facts", code: "INVALID_SOURCE", message: "Completa el punto de encuentro, Google Maps y fecha/hora de salida del transporte.", path: ["transport"] }] };
  const assets = resolveSemanticRuntimeAssets({ projectId: input.projectId, assets: input.assets });
  if (!assets.ok) return assets;
  const capabilities = resolveCapabilityConfigV1({
    commercialAccess: input.commercialAccess,
    payloads: input.capabilityPayloads,
    whatsappRsvp: resolveWhatsAppRsvpPayload({ candidate: facts.rsvpCandidate, eventName: facts.event.name.value }),
    supportedCapabilities: xvRomanticoManifest.supportedCapabilities,
  });
  if (!capabilities.ok) return capabilities;
  const { revision, release, ...design } = settings.data;
  const parsed = XvRomanticoDraftSchema.safeParse({
    schemaVersion: 1,
    release,
    publicFacts: content.data.publicFacts,
    content: { ...content.data.content, ...(transport.data ? { transport: transport.data } : {}) },
    design: { ...design, artwork: "jardin-floral-v1", sequence: content.data.content.moments.length === 2 ? "ceremonial" : "compact" },
    capabilities: { ...capabilities.data, ...resolveNoviRsvpCapability(input.commercialAccess) },
    assets: assets.data.references,
    provenance: {
      source: "event-form-answers", sourceRevision: input.factsRevision, capturedAt: input.capturedAt,
      sources: {
        facts: { fingerprint: fingerprintRuntimeSource({ facts, transport: transport.data ?? null }) },
        settings: { revision, fingerprint: fingerprintRuntimeSource(settings.data) },
        entitlements: { fingerprint: fingerprintRuntimeSource({ commercialAccess: input.commercialAccess, payloads: input.capabilityPayloads }) },
        assets: { count: assets.data.references.length, fingerprint: fingerprintRuntimeSource(assets.data.fingerprintSource) },
      },
    },
  });
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((issue) => ({ source: "output", code: "INVALID_OUTPUT", message: issue.message, path: issue.path.map(String) })) };
  return { ok: true, data: parsed.data };
}
