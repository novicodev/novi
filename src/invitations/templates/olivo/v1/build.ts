import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileOlivo, type CompileOlivoInput } from "./compile";
import type { OlivoProductionSettings } from "./schema";

export const olivoV1Build = defineBuild({
  accepts: (sources): sources is CompileOlivoInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "olivo",
  compile: compileOlivo,
  fromCanonical: (sources, settings: OlivoProductionSettings) => ({ ...sources, settings }),
});
