import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileVitral, type CompileVitralInput } from "./compile";
import type { VitralProductionSettings } from "./schema";

export const vitralV1Build = defineBuild({
  accepts: (sources): sources is CompileVitralInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "vitral",
  compile: compileVitral,
  fromCanonical: (sources, settings: VitralProductionSettings) => ({ ...sources, settings }),
});
