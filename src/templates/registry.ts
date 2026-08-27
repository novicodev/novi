import type { ReactNode } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import { BasicEventTemplate } from "./basic-event-v1";
import { EditorialCalidaTemplate } from "./editorial-calida-v1";
import { EleganteV1Template } from "./elegante-v1";

/**
 * Typed template registry — string key, NOT a DB table.
 *
 * Data-only contract (ADR-0002 rule 1): entries carry labels, renderOrder,
 * defaultConfig and theme — never components or functions. Composition lives in
 * each template's compose.tsx, imported only by invitations/renderer.
 * Adding a template requires only a new entry here and CHECK update in migration.
 * InvitationRenderer resolves template via this registry in code.
 */
export const templateRegistry = {
  "basic-event-v1": BasicEventTemplate,
  "editorial-calida-v1": EditorialCalidaTemplate,
  "elegante-v1": EleganteV1Template,
} as const;

export type TemplateId = keyof typeof templateRegistry;

/** Union of all registry entries — exposes common fields (.name/.id/.defaultConfig/.renderOrder). */
export type TemplateEntry = (typeof templateRegistry)[TemplateId];

/** Adapter context handed to every compose adapter. */
export type ComposeCtx = {
  config: InvitationConfig;
  preview?: boolean;
  /** Server-resolved guest identity (`?invitacion=` carve-out) — forwarded to greeting/WhatsApp islands. */
  identityName?: string | null;
};

/**
 * Per-template composition contract (ADR-0002 rule 2).
 * Generic over the template's own SectionId so Record<S, …> enforces
 * exactly one adapter per section at compile time.
 */
export type TemplateCompose<SectionId extends string = string> = {
  adapters: Record<SectionId, (ctx: ComposeCtx) => ReactNode>;
  wrap: (children: ReactNode, config: InvitationConfig) => ReactNode;
};

/**
 * Resolve template by id — returns null for unknown keys
 * so callers can fall back defensively instead of crashing.
 */
export function getTemplate(id: string): TemplateEntry | null {
  if (!(id in templateRegistry)) return null;
  return templateRegistry[id as TemplateId];
}

export function isValidTemplateId(id: string): id is TemplateId {
  return id in templateRegistry;
}
