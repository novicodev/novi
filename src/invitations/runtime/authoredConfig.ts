import { z } from "zod";
import { templateDefinitions, type AuthoredDraftOf, type AuthoredPublishedOf, type RegisteredTemplate } from "../templates/registry";

export type AuthoredRuntimeDraft = AuthoredDraftOf<RegisteredTemplate>;
export type AuthoredRuntimePublished = AuthoredPublishedOf<RegisteredTemplate>;

type SchemaUnion<T> = [z.ZodType<T>, ...z.ZodType<T>[]];

/** Each registered release validates with its own documentSchema. */
export const authoredDraftSchemas = templateDefinitions.map((definition) => definition.documentSchema.draft) as unknown as SchemaUnion<AuthoredRuntimeDraft>;
export const authoredPublishedSchemas = templateDefinitions.map((definition) => definition.documentSchema.published) as unknown as SchemaUnion<AuthoredRuntimePublished>;

/** Exact authored releases. Transitional/legacy stay at their own boundary. */
export const AuthoredRuntimeDraftSchema = z.union(authoredDraftSchemas);
export const AuthoredRuntimePublishedSchema = z.union(authoredPublishedSchemas);
