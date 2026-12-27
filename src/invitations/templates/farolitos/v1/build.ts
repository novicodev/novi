import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileFarolitos, type CompileFarolitosInput } from "./compile";
import type { FarolitosProductionSettings } from "./schema";

export const farolitosV1Build = defineBuild({
  accepts: (sources): sources is CompileFarolitosInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "farolitos",
  compile: compileFarolitos,
  fromCanonical: (sources, settings: FarolitosProductionSettings) => ({ ...sources, settings }),
});
