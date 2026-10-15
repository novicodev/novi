import { z } from "zod";
import { InvitationConfigV1DraftSchema, InvitationConfigV1PublishedSchema } from "./invitationConfigV1";
import { RosaDraftSchema, RosaPublishedSchema } from "../implementations/rosa-ceremonial/v1/schema";

/** Exactly the two authored releases. Transitional/legacy stay at their own boundary. */
export const AuthoredRuntimeDraftSchema = z.union([InvitationConfigV1DraftSchema, RosaDraftSchema]);
export const AuthoredRuntimePublishedSchema = z.union([InvitationConfigV1PublishedSchema, RosaPublishedSchema]);
export type AuthoredRuntimeDraft = z.infer<typeof AuthoredRuntimeDraftSchema>;
export type AuthoredRuntimePublished = z.infer<typeof AuthoredRuntimePublishedSchema>;
