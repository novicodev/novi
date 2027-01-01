import "server-only";
import type { RegisteredTemplateId } from "./registry";
import type { AnyTemplateBuild } from "./defineTemplate";
import { cuentoDeHadasV1Build } from "./cuento-de-hadas/v1/build";
import { vinoEditorialV1Build } from "./vino-editorial/v1/build";
import { hiloAzulV1Build } from "./hilo-azul/v1/build";
import { luzDeGraciaV1Build } from "./luz-de-gracia/v1/build";
import { rosaCeremonialV1Build } from "./rosa-ceremonial/v1/build";
import { sharedRuntimeV1Build } from "./shared-runtime/v1/build";
import { xvRomanticoV1Build } from "./xv-romantico/v1/build";
import { vitralV1Build } from "./vitral/v1/build";
import { jardinDePapelV1Build } from "./jardin-de-papel/v1/build";
import { daliaCoralV1Build } from "./dalia-coral/v1/build";
import { olivoV1Build } from "./olivo/v1/build";
import { azaharV1Build } from "./azahar/v1/build";
import { nocheEncantadaV1Build } from "./noche-encantada/v1/build";

/**
 * Server-only compilers, one per registered template version. Kept apart from
 * `registry.ts` because compilers depend on "server-only" and the registry is
 * read by client components. `satisfies` makes typecheck fail when a
 * registered version has no compiler or a compiler has no registered version.
 */
export const templateBuilders = {
  "shared-runtime@1": sharedRuntimeV1Build,
  "xv-romantico@1": xvRomanticoV1Build,
  "rosa-ceremonial@1": rosaCeremonialV1Build,
  "luz-de-gracia@1": luzDeGraciaV1Build,
  "cuento-de-hadas@1": cuentoDeHadasV1Build,
  "vino-editorial@1": vinoEditorialV1Build,
  "hilo-azul@1": hiloAzulV1Build,
  "vitral@1": vitralV1Build,
  "jardin-de-papel@1": jardinDePapelV1Build,
  "dalia-coral@1": daliaCoralV1Build,
  "olivo@1": olivoV1Build,
  "azahar@1": azaharV1Build,
  "noche-encantada@1": nocheEncantadaV1Build,
} as const satisfies Record<RegisteredTemplateId, AnyTemplateBuild>;

export type TemplateBuilders = typeof templateBuilders;
