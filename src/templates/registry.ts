import { BasicEventTemplate } from "./basic-event-v1";
import { EditorialCalidaTemplate } from "./editorial-calida-v1";

/**
 * Typed template registry — string key, NOT a DB table.
 * Adding a template requires only a new entry here and CHECK update in migration.
 * InvitationRenderer resolves template via this registry in code.
 */
export const templateRegistry = {
  "basic-event-v1": BasicEventTemplate,
  "editorial-calida-v1": EditorialCalidaTemplate,
} as const;

export type TemplateId = keyof typeof templateRegistry;

/**
 * Resolve template by id — returns null for unknown keys
 * so callers can render notFound() gracefully instead of crashing.
 */
export function getTemplate(id: string) {
  return (templateRegistry as Record<string, unknown>)[id] ?? null;
}

export function isValidTemplateId(id: string): id is TemplateId {
  return id in templateRegistry;
}
