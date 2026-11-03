import { z } from "zod";
import { InvitationConfigV1DraftSchema, InvitationConfigV1PublishedSchema } from "./invitationConfigV1";
import { XvRomanticoDraftSchema, XvRomanticoPublishedSchema } from "../templates/xv-romantico/v1/schema";
import { RosaDraftSchema, RosaPublishedSchema } from "../templates/rosa-ceremonial/v1/schema";
import { LuzDraftSchema, LuzPublishedSchema } from "../templates/luz-de-gracia/v1/schema";

/** Exact authored releases. Transitional/legacy stay at their own boundary. */
export const AuthoredRuntimeDraftSchema = z.union([InvitationConfigV1DraftSchema, RosaDraftSchema, LuzDraftSchema, XvRomanticoDraftSchema]);
export const AuthoredRuntimePublishedSchema = z.union([InvitationConfigV1PublishedSchema, RosaPublishedSchema, LuzPublishedSchema, XvRomanticoPublishedSchema]);
export type AuthoredRuntimeDraft = z.infer<typeof AuthoredRuntimeDraftSchema>;
export type AuthoredRuntimePublished = z.infer<typeof AuthoredRuntimePublishedSchema>;
