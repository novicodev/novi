import type { ComponentType } from "react";
import { getTemplateDefinition, templateDefinitions } from "../templates/registry";
import type { RuntimeRelease } from "./types";
import type { InvitationTheme } from "./theme";

export type RuntimeImplementationModule = {
  default: ComponentType<{ data: never }>;
};

export type RuntimeRegistryEntry = {
  release: RuntimeRelease;
  label: string;
  theme: InvitationTheme;
  /** Render-only releases stay out of authoring selectors until sales supports them. */
  selectable?: boolean;
  load: () => Promise<RuntimeImplementationModule>;
};

/** Serializable allowlist for the admin authoring control. */
export const runtimeReleaseOptions = templateDefinitions
  .filter((definition) => definition.selectable)
  .map(({ release, label }) => ({ release, label }));

/** Exact `implementationKey@version` lookup in the template registry; no latest fallback. */
export function getRuntimeImplementation(release: RuntimeRelease): RuntimeRegistryEntry | null {
  return getTemplateDefinition(release) as RuntimeRegistryEntry | null;
}

export function hasRuntimeRelease(release: RuntimeRelease): boolean {
  return getTemplateDefinition(release) !== null;
}
