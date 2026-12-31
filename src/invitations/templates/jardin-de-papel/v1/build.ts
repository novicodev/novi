import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileJardinDePapel, type CompileJardinDePapelInput } from "./compile";
import type { JardinDePapelProductionSettings } from "./schema";

export const jardinDePapelV1Build = defineBuild({
  accepts: (sources): sources is CompileJardinDePapelInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "jardin-de-papel",
  compile: compileJardinDePapel,
  fromCanonical: (sources, settings: JardinDePapelProductionSettings) => ({ ...sources, settings }),
});
