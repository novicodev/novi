import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileLuzDePrueba, type CompileLuzDePruebaInput } from "./compile";
import type { LuzDePruebaProductionSettings } from "./schema";

export const luzDePruebaV1Build = defineBuild({
  accepts: (sources): sources is CompileLuzDePruebaInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "luz-de-prueba",
  compile: compileLuzDePrueba,
  fromCanonical: (sources, settings: LuzDePruebaProductionSettings) => ({ ...sources, settings }),
});
