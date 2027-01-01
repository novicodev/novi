import type { z } from "zod";
import type { RuntimeRelease } from "@/invitations/runtime/types";
import { cuentoDeHadasV1 } from "./cuento-de-hadas/v1/definition";
import { vinoEditorialV1 } from "./vino-editorial/v1/definition";
import { hiloAzulV1 } from "./hilo-azul/v1/definition";
import { luzDeGraciaV1 } from "./luz-de-gracia/v1/definition";
import { rosaCeremonialV1 } from "./rosa-ceremonial/v1/definition";
import { sharedRuntimeV1 } from "./shared-runtime/v1/definition";
import { xvRomanticoV1 } from "./xv-romantico/v1/definition";
import { vitralV1 } from "./vitral/v1/definition";
import { jardinDePapelV1 } from "./jardin-de-papel/v1/definition";
import { daliaCoralV1 } from "./dalia-coral/v1/definition";
import { olivoV1 } from "./olivo/v1/definition";
import { azaharV1 } from "./azahar/v1/definition";
import { nocheEncantadaV1 } from "./noche-encantada/v1/definition";

/**
 * The only place that enumerates template versions. Each import is a literal
 * so Next/Turbopack keeps independent implementation chunks on the server. It
 * does not split what the browser downloads: every client file of every template
 * is in the one route of sold invitations, so heavy code there is brought with
 * `import()` from a client file (see `kit/scenes/LiveScenes.tsx`). Never replace with
 * a template string, filesystem discovery or an implicit latest-version
 * fallback. Compilers are registered, type-checked against this list, in the
 * server-only `builders.ts`.
 */
export const templateDefinitions = [
  sharedRuntimeV1,
  xvRomanticoV1,
  rosaCeremonialV1,
  luzDeGraciaV1,
  cuentoDeHadasV1,
  vinoEditorialV1,
  hiloAzulV1,
  vitralV1,
  jardinDePapelV1,
  daliaCoralV1,
  olivoV1,
  azaharV1,
  nocheEncantadaV1,
] as const;

export type RegisteredTemplate = (typeof templateDefinitions)[number];
export type RegisteredTemplateId = RegisteredTemplate["id"];
export type ProductionTemplate = Extract<RegisteredTemplate, { production: object }>;

export type AuthoredDraftOf<T extends RegisteredTemplate> = z.output<T["documentSchema"]["draft"]>;
export type AuthoredPublishedOf<T extends RegisteredTemplate> = z.output<T["documentSchema"]["published"]>;
export type TemplateDataOf<T extends RegisteredTemplate> = ReturnType<T["project"]>;

/** Exact lookup; never matches by prototype keys or by a newer version. */
export function getTemplateDefinition(release: RuntimeRelease): RegisteredTemplate | null {
  return templateDefinitions.find((definition) =>
    definition.release.implementationKey === release.implementationKey && definition.release.version === release.version) ?? null;
}

export function isProductionTemplate(definition: RegisteredTemplate): definition is ProductionTemplate {
  return definition.production !== null;
}

/** Production recipes available for confirmation; at most one per commercial design. */
export const productionTemplates = templateDefinitions.filter(isProductionTemplate);

export function getProductionTemplate(release: RuntimeRelease): ProductionTemplate | null {
  const definition = getTemplateDefinition(release);
  return definition && isProductionTemplate(definition) ? definition : null;
}

export function productionTemplateForDesign(design: string): ProductionTemplate | null {
  return productionTemplates.find((definition) => definition.release.implementationKey === design) ?? null;
}

/**
 * Authored documents carry their exact release, schemaVersion and publicFacts.
 * Legacy and transitional Shared facts documents stay at their own boundary.
 */
export function authoredTemplateFor(document: { release: RuntimeRelease }): RegisteredTemplate | null {
  if (!("schemaVersion" in document) || !("publicFacts" in document)) return null;
  return getTemplateDefinition(document.release);
}

/** Type guard over any runtime union: true only for a registered authored document. */
export function isAuthoredRuntimeDocument<T extends { release: RuntimeRelease }>(document: T): document is Extract<T, { publicFacts: unknown }> {
  return authoredTemplateFor(document) !== null;
}
