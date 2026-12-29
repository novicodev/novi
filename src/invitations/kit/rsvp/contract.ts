import { z } from "zod";
import { NoviSignatureSchema } from "@/invitations/kit/signature/contract";
import { CapabilityConfigSchema } from "@/invitations/runtime/invitationConfigV1";
import type { ResolvedCommercialAccess } from "@/lib/commercial/entitlements";

/** Release-only, additive v1 extension; no guest data belongs in this marker. */
export const ReactRsvpCapabilitiesSchema = CapabilityConfigSchema.extend({
  noviRsvp: z.object({
    payload: z.object({
      version: z.literal(1), source: z.literal("invitation-token"),
      /** The invitation names its guest and answers with its scene. One published before this existed does not have it, and stays as it was. */
      greeting: z.literal(true).optional(),
    }).strict(),
    fallback: z.literal("generic"),
  }).strict().optional(),
  noviSignature: NoviSignatureSchema.optional(),
}).refine(value => !(value.noviRsvp && value.whatsappRsvp), {
  message: "Only one RSVP channel is allowed.",
});

export function resolveNoviRsvpCapability(access: ResolvedCommercialAccess) {
  return access.issues.length === 0 && access.entitlements.includes("noviRsvp") && access.entitlements.includes("guestManagement")
    ? { noviRsvp: { payload: { version: 1 as const, source: "invitation-token" as const, greeting: true as const }, fallback: "generic" as const } }
    : {};
}
