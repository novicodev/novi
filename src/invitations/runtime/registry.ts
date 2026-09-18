import type { ComponentType } from "react";
import type { InvitationData, RuntimeRelease, SharedRuntimeInvitationData } from "./types";
import type { InvitationTheme } from "./theme";
import { catalinaTheme } from "@/invitations/implementations/catalina-xv/v1/theme";
import { isabellaTheme } from "@/invitations/implementations/isabella-jardin-luz/v1/theme";

export type RuntimeImplementationModule = {
  default:
    | ComponentType<{ data: InvitationData }>
    | ComponentType<{ data: SharedRuntimeInvitationData }>;
};

export type RuntimeRegistryEntry = {
  release: RuntimeRelease;
  label: string;
  theme: InvitationTheme;
  load: () => Promise<RuntimeImplementationModule>;
};

function releaseId(release: RuntimeRelease): string {
  return `${release.implementationKey}@${release.version}`;
}

/**
 * Explicit allowlist. Every import path is a literal so Next/Turbopack can
 * build an independent implementation chunk. Never replace with a template
 * string, filesystem discovery, or an implicit latest-version fallback.
 */
export const runtimeRegistry = {
  "catalina-xv@1": {
    release: { implementationKey: "catalina-xv", version: 1 },
    label: "Catalina · cuento de hadas",
    theme: catalinaTheme,
    load: () => import("@/invitations/implementations/catalina-xv/v1/Invitation"),
  },
  "isabella-jardin-luz@1": {
    release: { implementationKey: "isabella-jardin-luz", version: 1 },
    label: "Isabella · jardín de luz",
    theme: isabellaTheme,
    load: () => import("@/invitations/implementations/isabella-jardin-luz/v1/Invitation"),
  },
  "shared-runtime@1": {
    release: { implementationKey: "shared-runtime", version: 1 },
    label: "Runtime compartido · v1",
    theme: {
      className: "shared-runtime-theme",
      colors: { background: "#fbf8f1", surface: "#fffdfb", text: "#2d2730", muted: "#5f5960", primary: "#6b3f58", accent: "#8b5e34" },
      typography: { body: "DM Sans, ui-sans-serif, sans-serif", display: "Playfair Display, ui-serif, serif", script: "Parisienne, cursive" },
    },
    load: () => import("@/invitations/implementations/shared-runtime/v1/Invitation"),
  },
} as const satisfies Record<string, RuntimeRegistryEntry>;

/** Serializable allowlist for the admin authoring control. */
export const runtimeReleaseOptions = Object.values(runtimeRegistry).map(({ release, label }) => ({
  release,
  label,
}));

export function getRuntimeImplementation(
  release: RuntimeRelease,
): RuntimeRegistryEntry | null {
  const entry = runtimeRegistry[releaseId(release) as keyof typeof runtimeRegistry];
  if (!entry) return null;
  if (
    entry.release.implementationKey !== release.implementationKey ||
    entry.release.version !== release.version
  ) {
    return null;
  }
  return entry;
}

export function hasRuntimeRelease(release: RuntimeRelease): boolean {
  return getRuntimeImplementation(release) !== null;
}
