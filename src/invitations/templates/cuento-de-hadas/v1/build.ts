import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileCuentoDeHadas, type CompileCuentoDeHadasInput } from "./compile";
import type { CuentoDeHadasProductionSettings } from "./schema";

export const cuentoDeHadasV1Build = defineBuild({
  accepts: (sources): sources is CompileCuentoDeHadasInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "cuento-de-hadas",
  compile: compileCuentoDeHadas,
  fromCanonical: (sources, settings: CuentoDeHadasProductionSettings) => ({ ...sources, settings }),
});
