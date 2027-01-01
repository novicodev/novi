import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileAzahar, type CompileAzaharInput } from "./compile";
import type { AzaharProductionSettings } from "./schema";

export const azaharV1Build = defineBuild({
  accepts: (sources): sources is CompileAzaharInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "azahar",
  compile: compileAzahar,
  fromCanonical: (sources, settings: AzaharProductionSettings) => ({ ...sources, settings }),
});
