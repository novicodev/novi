import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileXvRomantico, type CompileXvRomanticoInput } from "./compile";
import type { XvRomanticoProductionSettings } from "./schema";

export const xvRomanticoV1Build = defineBuild({
  accepts: (sources): sources is CompileXvRomanticoInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "xv-romantico",
  compile: compileXvRomantico,
  fromCanonical: (sources, settings: XvRomanticoProductionSettings) => ({ ...sources, settings }),
});
