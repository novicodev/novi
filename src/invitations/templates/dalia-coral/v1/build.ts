import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileDaliaCoral, type CompileDaliaCoralInput } from "./compile";
import type { DaliaCoralProductionSettings } from "./schema";

export const daliaCoralV1Build = defineBuild({
  accepts: (sources): sources is CompileDaliaCoralInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "dalia-coral",
  compile: compileDaliaCoral,
  fromCanonical: (sources, settings: DaliaCoralProductionSettings) => ({ ...sources, settings }),
});
