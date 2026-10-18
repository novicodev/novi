import "server-only";
import { RUNTIME_CAPABILITIES } from "@/invitations/runtime/types";
import {
  compilerError,
  serializablePath,
  resolveContentConfigV1,
  resolveCapabilityConfigV1,
  resolveSemanticRuntimeAssets,
  validateCanonicalRuntimeInput,
  type CanonicalRuntimeInput,
  type CompilerResult,
} from "@/invitations/runtime/compiler/canonical";
import { InvitationConfigV1DraftSchema, type InvitationConfigV1Draft } from "@/invitations/runtime/invitationConfigV1";
import { isSharedRuntimeCapabilitySupportedByLayout } from "@/invitations/runtime/layouts/catalog";
import { deriveContentProfile } from "@/invitations/runtime/composition/contentProfile";
import { isCompositionCompatible, resolveCompositionPlan } from "@/invitations/runtime/composition/catalog";
import { resolveDesignConfig, type DesignConfigBrief } from "@/invitations/runtime/resolveDesignConfig";
import { resolveRuntimeFacts } from "@/invitations/runtime/runtimeFacts";
import { fingerprintRuntimeSource } from "@/invitations/runtime/sourceFingerprint";
import { resolveWhatsAppRsvpPayload } from "@/invitations/runtime/whatsappRsvp";

export type CompileInvitationConfigV1Input = CanonicalRuntimeInput & { brief: DesignConfigBrief };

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
    return compilerError(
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
    supportedCapabilities: RUNTIME_CAPABILITIES.filter((capability) =>
      isSharedRuntimeCapabilitySupportedByLayout({ layoutKey: design.data.config.composition.layoutKey, capability })),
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
    return compilerError("brief", "INVALID_BRIEF", "El mundo visual y la composición no usan una tupla aprobada.");
  }
  return { ok: true, data: parsed.data };
}
