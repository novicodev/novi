import "server-only";
import { defineBuild } from "../../defineTemplate";
import { compile__Pascal__, type Compile__Pascal__Input } from "./compile";
import type { __Pascal__ProductionSettings } from "./schema";

export const __camel__V1Build = defineBuild({
  accepts: (sources): sources is Compile__Pascal__Input => typeof sources === "object" && sources !== null && "settings" in sources
    && (sources as { settings: { release?: { implementationKey?: string } } }).settings.release?.implementationKey === "__slug__",
  compile: compile__Pascal__,
  fromCanonical: (sources, settings: __Pascal__ProductionSettings) => ({ ...sources, settings }),
});
