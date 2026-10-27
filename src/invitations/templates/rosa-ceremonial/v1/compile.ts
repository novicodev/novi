import { resolveNoviRsvpCapability } from "@/invitations/kit/rsvp/contract";
import "server-only";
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
import { RosaDraftSchema, RosaProductionSettingsSchema, type RosaDraft, type RosaProductionSettings } from "./schema";
import { rosaCeremonialManifest } from "./manifest";

/** #278 owns private persistence and trusted selection of these settings. */
export type CompileRosaInput = CanonicalRuntimeInput & { settings: RosaProductionSettings };

export function compileRosa(input: CompileRosaInput): CompilerResult<RosaDraft> {
  const check = validateCanonicalRuntimeInput(input);
  if (!check.ok) return check;
  const settings = RosaProductionSettingsSchema.safeParse(input.settings);
  if (!settings.success) return { ok: false, errors: [{ source: "output", code: "INVALID_OUTPUT", message: "Ajustes de Rosa incompatibles con la release." }] };
  const facts = resolveRuntimeFacts({ answers: input.correctedAnswers, identity: input.event, capabilities: input.commercialAccess.onboardingCapabilities });
  const content = resolveContentConfigV1({ facts, timeZone: input.event.timeZone });
  if (!content.ok) return content;
  const assets = resolveSemanticRuntimeAssets({ projectId: input.projectId, assets: input.assets });
  if (!assets.ok) return assets;
  const capabilities = resolveCapabilityConfigV1({
    commercialAccess: input.commercialAccess,
    payloads: input.capabilityPayloads,
    whatsappRsvp: resolveWhatsAppRsvpPayload({ candidate: facts.rsvpCandidate, eventName: facts.event.name.value }),
    supportedCapabilities: rosaCeremonialManifest.supportedCapabilities,
  });
  if (!capabilities.ok) return capabilities;
  const { revision, release, ...design } = settings.data;
  const parsed = RosaDraftSchema.safeParse({
    schemaVersion: 1,
    release,
    publicFacts: content.data.publicFacts,
    content: content.data.content,
    design: { ...design, artwork: "rosa-tul-v1", sequence: content.data.content.moments.length === 2 ? "ceremonial" : "compact" },
    capabilities: { ...capabilities.data, ...resolveNoviRsvpCapability(input.commercialAccess) },
    assets: assets.data.references,
    provenance: {
      source: "event-form-answers", sourceRevision: input.factsRevision, capturedAt: input.capturedAt,
      sources: {
        facts: { fingerprint: fingerprintRuntimeSource(facts) },
        settings: { revision, fingerprint: fingerprintRuntimeSource(settings.data) },
        entitlements: { fingerprint: fingerprintRuntimeSource({ commercialAccess: input.commercialAccess, payloads: input.capabilityPayloads }) },
        assets: { count: assets.data.references.length, fingerprint: fingerprintRuntimeSource(assets.data.fingerprintSource) },
      },
    },
  });
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((issue) => ({ source: "output", code: "INVALID_OUTPUT", message: issue.message, path: issue.path.map(String) })) };
  return { ok: true, data: parsed.data };
}
