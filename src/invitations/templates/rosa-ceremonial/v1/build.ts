import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileRosa, type CompileRosaInput } from "./compile";
import type { RosaProductionSettings } from "./schema";

export const rosaCeremonialV1Build = defineBuild({
  accepts: (sources): sources is CompileRosaInput => typeof sources === "object" && sources !== null && "settings" in sources,
  compile: compileRosa,
  fromCanonical: (sources, settings: RosaProductionSettings) => ({ ...sources, settings }),
});
