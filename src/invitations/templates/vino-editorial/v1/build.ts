import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileVinoEditorial, type CompileVinoEditorialInput } from "./compile";
import type { VinoEditorialProductionSettings } from "./schema";

export const vinoEditorialV1Build = defineBuild({
  accepts: (sources): sources is CompileVinoEditorialInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "vino-editorial",
  compile: compileVinoEditorial,
  fromCanonical: (sources, settings: VinoEditorialProductionSettings) => ({ ...sources, settings }),
});
