import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileHiloAzul, type CompileHiloAzulInput } from "./compile";
import type { HiloAzulProductionSettings } from "./schema";

export const hiloAzulV1Build = defineBuild({
  accepts: (sources): sources is CompileHiloAzulInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "hilo-azul",
  compile: compileHiloAzul,
  fromCanonical: (sources, settings: HiloAzulProductionSettings) => ({ ...sources, settings }),
});
