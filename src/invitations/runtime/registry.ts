import { xvRomanticoManifest } from "../templates/xv-romantico/v1/manifest";
import type { XvRomanticoInvitationData } from "../templates/xv-romantico/v1/project";
import { rosaCeremonialManifest } from "../templates/rosa-ceremonial/v1/manifest";
import type { RosaInvitationData } from "../templates/rosa-ceremonial/v1/project";
import { luzDeGraciaManifest } from "../templates/luz-de-gracia/v1/manifest";
import type { LuzInvitationData } from "../templates/luz-de-gracia/v1/project";
import type { ComponentType } from "react";
import type { InvitationData, RuntimeRelease, SharedRuntimeInvitationData } from "./types";
import type { InvitationTheme } from "./theme";

export type RuntimeImplementationModule = {
  default:
    | ComponentType<{ data: InvitationData }>
    | ComponentType<{ data: SharedRuntimeInvitationData }>
    | ComponentType<{ data: RosaInvitationData }>
    | ComponentType<{ data: LuzInvitationData }>
    | ComponentType<{ data: XvRomanticoInvitationData }>;
};

export type RuntimeRegistryEntry = {
  release: RuntimeRelease;
  label: string;
  theme: InvitationTheme;
  /** Render-only releases stay out of authoring selectors until sales supports them. */
  selectable?: boolean;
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
  "shared-runtime@1": {
    release: { implementationKey: "shared-runtime", version: 1 },
    label: "Runtime compartido · v1",
    theme: {
      className: "shared-runtime-theme",
      colors: { background: "#fbf8f1", surface: "#fffdfb", text: "#2d2730", muted: "#5f5960", primary: "#6b3f58", accent: "#8b5e34" },
      typography: { body: "DM Sans, ui-sans-serif, sans-serif", display: "Playfair Display, ui-serif, serif", script: "Parisienne, cursive" },
    },
    load: () => import("@/invitations/templates/shared-runtime/v1/Invitation"),
  },
  "xv-romantico@1": {
    release: xvRomanticoManifest.release, label: xvRomanticoManifest.label,
    theme: { className: "xv-romantico-theme", colors: { background: "#fffafd", surface: "#fffafd", text: "#62485d", muted: "#62485d", primary: "#765a72", accent: "#765a72" }, typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" } },
    load: () => import("@/invitations/templates/xv-romantico/v1/Invitation"),
  },
  "rosa-ceremonial@1": {
    release: rosaCeremonialManifest.release,
    label: rosaCeremonialManifest.label,
    theme: {
      className: "rosa-ceremonial-theme",
      colors: { background: "#fffaf5", surface: "#fffaf5", text: "#62485d", muted: "#62485d", primary: "#72566e", accent: "#72566e" },
      typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" },
    },
    load: () => import("@/invitations/templates/rosa-ceremonial/v1/Invitation"),
  },
  "luz-de-gracia@1": {
    release: luzDeGraciaManifest.release,
    label: luzDeGraciaManifest.label,
    theme: {
      className: "luz-de-gracia-theme",
      colors: { background: "#FAF8F2", surface: "#FFFDF8", text: "#34332F", muted: "#756C5B", primary: "#756C5B", accent: "#C2A46D" },
      typography: { body: "Arial, sans-serif", display: "Georgia, serif", script: "cursive" },
    },
    selectable: false,
    load: () => import("@/invitations/templates/luz-de-gracia/v1/Invitation"),
  },
} as const satisfies Record<string, RuntimeRegistryEntry>;

/** Serializable allowlist for the admin authoring control. */
export const runtimeReleaseOptions = Object.values(runtimeRegistry)
  .filter((entry) => (entry as RuntimeRegistryEntry).selectable !== false)
  .map(({ release, label }) => ({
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
