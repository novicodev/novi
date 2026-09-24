import { z } from "zod";

export const ProjectModeSchema = z.enum(["shared-runtime", "legacy-template"]);
export type ProjectMode = z.infer<typeof ProjectModeSchema>;

export function hasLegacyTemplate(mode: ProjectMode): boolean {
  return mode === "legacy-template";
}
