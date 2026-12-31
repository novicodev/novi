import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileHastaLaMedianoche, type CompileHastaLaMedianocheInput } from "./compile";
import type { HastaLaMedianocheProductionSettings } from "./schema";

export const hastaLaMedianocheV1Build = defineBuild({
  accepts: (sources): sources is CompileHastaLaMedianocheInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "hasta-la-medianoche",
  compile: compileHastaLaMedianoche,
  fromCanonical: (sources, settings: HastaLaMedianocheProductionSettings) => ({ ...sources, settings }),
});
