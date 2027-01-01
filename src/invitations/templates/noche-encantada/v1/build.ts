import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileNocheEncantada, type CompileNocheEncantadaInput } from "./compile";
import type { NocheEncantadaProductionSettings } from "./schema";

export const nocheEncantadaV1Build = defineBuild({
  accepts: (sources): sources is CompileNocheEncantadaInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "noche-encantada",
  compile: compileNocheEncantada,
  fromCanonical: (sources, settings: NocheEncantadaProductionSettings) => ({ ...sources, settings }),
});
