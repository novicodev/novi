import { z } from "zod";
import { SHARED_RUNTIME_LAYOUT_KEYS, type SharedRuntimeLayoutKey } from "../types";
import { SHARED_RUNTIME_HERO_FOCAL_POINTS } from "../layouts/catalog";

export const HERO_ZONES = ["top", "center", "bottom", "start", "end"] as const;
export const HERO_OVERLAYS = ["scrim-bottom", "scrim-start", "soft-panel", "solid-panel"] as const;
export const HERO_HEIGHTS = ["compact", "viewport", "extended"] as const;
export const HERO_DECORATION_ZONES = ["corners", "top-edge", "bottom-edge"] as const;

const HeroContractBaseSchema = z.object({
  layoutKey: z.enum(SHARED_RUNTIME_LAYOUT_KEYS),
  mediaFocalPoint: z.enum(SHARED_RUNTIME_HERO_FOCAL_POINTS),
  textZone: z.enum(HERO_ZONES),
  textAlignment: z.enum(["start", "center"]),
  overlay: z.enum(HERO_OVERLAYS),
  height: z.enum(HERO_HEIGHTS),
  decorationZones: z.array(z.enum(HERO_DECORATION_ZONES)).max(1),
}).strict();

export type HeroContract = z.infer<typeof HeroContractBaseSchema>;

// The release owns these complete tuples. A project supplies only its already
// validated semantic focal point; it cannot mix presentation fields freely.
export const HERO_CONTRACT_CATALOG = [
  { layoutKey: "portrait-ceremony", mediaFocalPoint: "center", textZone: "bottom", textAlignment: "center", overlay: "solid-panel", height: "compact", decorationZones: ["corners"] },
  { layoutKey: "portrait-ceremony", mediaFocalPoint: "top", textZone: "bottom", textAlignment: "center", overlay: "solid-panel", height: "compact", decorationZones: ["corners"] },
  { layoutKey: "garden-editorial", mediaFocalPoint: "right", textZone: "start", textAlignment: "start", overlay: "scrim-start", height: "viewport", decorationZones: ["corners"] },
  { layoutKey: "garden-editorial", mediaFocalPoint: "center", textZone: "bottom", textAlignment: "center", overlay: "scrim-bottom", height: "viewport", decorationZones: ["corners"] },
  { layoutKey: "night-editorial", mediaFocalPoint: "left", textZone: "end", textAlignment: "start", overlay: "soft-panel", height: "viewport", decorationZones: [] },
  { layoutKey: "night-editorial", mediaFocalPoint: "center", textZone: "bottom", textAlignment: "center", overlay: "soft-panel", height: "viewport", decorationZones: [] },
  { layoutKey: "artwork-celebration", mediaFocalPoint: "top", textZone: "bottom", textAlignment: "center", overlay: "solid-panel", height: "extended", decorationZones: [] },
  { layoutKey: "artwork-celebration", mediaFocalPoint: "center", textZone: "bottom", textAlignment: "center", overlay: "solid-panel", height: "extended", decorationZones: [] },
] as const satisfies readonly HeroContract[];

export const HeroContractSchema = HeroContractBaseSchema.refine((value) => HERO_CONTRACT_CATALOG.some((entry) =>
  entry.layoutKey === value.layoutKey &&
  entry.mediaFocalPoint === value.mediaFocalPoint &&
  entry.textZone === value.textZone &&
  entry.textAlignment === value.textAlignment &&
  entry.overlay === value.overlay &&
  entry.height === value.height &&
  entry.decorationZones.length === value.decorationZones.length &&
  entry.decorationZones.every((zone, index) => zone === value.decorationZones[index]),
), "Hero presentation must match a release-owned tuple");

export function resolveHeroContract(input: {
  layoutKey: SharedRuntimeLayoutKey;
  mediaFocalPoint: HeroContract["mediaFocalPoint"];
  hasCornerDecoration?: boolean;
}): HeroContract {
  const contract = HERO_CONTRACT_CATALOG.find((entry) =>
    entry.layoutKey === input.layoutKey && entry.mediaFocalPoint === input.mediaFocalPoint,
  );
  if (!contract || (input.hasCornerDecoration && !(contract.decorationZones as readonly string[]).includes("corners"))) {
    throw new Error("Hero focal point, text and decoration zones require a cataloged tuple");
  }
  return HeroContractSchema.parse(contract);
}
