import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compileZapatillaDeCristal, type CompileZapatillaDeCristalInput } from "./compile";
import type { ZapatillaDeCristalProductionSettings } from "./schema";

export const zapatillaDeCristalV1Build = defineBuild({
  accepts: (sources): sources is CompileZapatillaDeCristalInput => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "zapatilla-de-cristal",
  compile: compileZapatillaDeCristal,
  fromCanonical: (sources, settings: ZapatillaDeCristalProductionSettings) => ({ ...sources, settings }),
});
