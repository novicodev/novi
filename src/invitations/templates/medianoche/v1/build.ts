import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileMedianoche, type CompileMedianocheInput } from "./compile";
import type { MedianocheProductionSettings } from "./schema";

export const medianocheV1Build = defineBuild({
  accepts: (sources): sources is CompileMedianocheInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "medianoche",
  compile: compileMedianoche,
  fromCanonical: (sources, settings: MedianocheProductionSettings) => ({ ...sources, settings }),
});
