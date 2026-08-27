import { Fragment } from "react";
import type { ReactNode } from "react";
import type { InvitationConfig } from "@/lib/validation/invitation";
import {
  templateRegistry,
  type ComposeCtx,
  type TemplateCompose,
  type TemplateId,
} from "@/templates/registry";
import { basicEventV1Compose } from "@/templates/basic-event-v1/compose";
import { editorialCalidaV1Compose } from "@/templates/editorial-calida-v1/compose";
import { eleganteV1Compose } from "@/templates/elegante-v1/compose";

type RendererProps = {
  config: InvitationConfig;
  preview?: boolean;
  /** Server-resolved guest identity (`?invitacion=` carve-out) — forwarded to greeting/WhatsApp islands. */
  identityName?: string | null;
};

type RendererFC = React.FC<RendererProps>;

/**
 * The ONLY importer of compose modules (ADR-0002 rule 2): registry stays
 * data-only so admin/client surfaces never ship section components.
 */
const COMPOSES: Record<TemplateId, TemplateCompose> = {
  "basic-event-v1": basicEventV1Compose,
  "editorial-calida-v1": editorialCalidaV1Compose,
  "elegante-v1": eleganteV1Compose,
};

/**
 * One component per template: iterates the entry's declared renderOrder
 * through its compose adapters, then applies wrap() (which injects themeVars
 * for templates that declare a var table). Adding a template needs zero
 * changes here beyond its compose entry above.
 */
function createTemplateRenderer(
  id: TemplateId,
  compose: TemplateCompose
): RendererFC {
  const entry = templateRegistry[id];
  return function TemplateRenderer({ config, preview, identityName }: RendererProps) {
    const ctx: ComposeCtx = { config, preview, identityName };
    const children: ReactNode[] = entry.renderOrder.map((sectionId) => (
      // Keyed Fragment avoids missing-key warnings without adding DOM nodes
      <Fragment key={sectionId}>{compose.adapters[sectionId](ctx)}</Fragment>
    ));
    return compose.wrap(children, config);
  };
}

// Built once at module scope → identical FC identity across calls, matching
// the previous switch's stable components (editor preview state never remounts).
const RENDERERS = Object.fromEntries(
  Object.entries(COMPOSES).map(([id, compose]) => [
    id,
    createTemplateRenderer(id as TemplateId, compose),
  ])
) as Record<TemplateId, RendererFC>;

/**
 * Factory — resolves templateId via registry to its composed renderer.
 * Returns null for unknown/null so callers can notFound(); no default template.
 * RSC-friendly: no hooks, pure dispatch, statically analyzable imports.
 */
export function getRenderer(
  templateId: string | null | undefined
): RendererFC | null {
  if (!templateId || !(templateId in templateRegistry)) return null;
  return RENDERERS[templateId as TemplateId];
}
