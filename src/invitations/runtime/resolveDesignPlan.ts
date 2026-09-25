import {
  RUNTIME_CAPABILITIES,
  type RuntimeCapability,
  type SharedRuntimeDraftAsset,
  type SharedRuntimeThemeTokens,
  type SharedRuntimeVariants,
  type SharedRuntimeDesignPlanKey,
  type SharedRuntimeLayoutKey,
} from "./types";
import {
  resolveDesignConfig,
  type DesignConfigBrief,
} from "./resolveDesignConfig";

export type DesignPlanBrief = DesignConfigBrief;

export type AuthorizedRuntimeAsset = {
  assetId: string;
  assetIntent: "hero" | "gallery" | "audio" | "logo" | null;
  displayOrder: number | null;
  approvedAlt: string | null;
  purpose: "invitation" | "reference" | null;
  usageConsentAt: string | null;
};

export type ResolvedDesignPlan = {
  key: SharedRuntimeDesignPlanKey;
  revision: 1;
  layoutKey: SharedRuntimeLayoutKey;
  variants: SharedRuntimeVariants;
  themeTokens: SharedRuntimeThemeTokens;
  designPreferences: {
    mood: "romantic" | "editorial" | "celebratory";
    density: "airy" | "balanced";
    motion: "none" | "subtle";
  };
  capabilities: RuntimeCapability[];
  assets: SharedRuntimeDraftAsset[];
  provenance: {
    source: "approved-runtime-brief";
    sourceRevision: number;
    briefDefinitionId: string;
    briefDefinitionVersion: number;
  };
};

export type ResolveDesignPlanResult =
  | { ok: true; data: ResolvedDesignPlan }
  | { ok: false; code: "INVALID_BRIEF" | "UNSUPPORTED_BRIEF" | "INVALID_CAPABILITIES" | "INVALID_ASSETS"; error: string };

function isRuntimeCapability(value: string): value is RuntimeCapability {
  return (RUNTIME_CAPABILITIES as readonly string[]).includes(value);
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isAuthorizedRuntimeAsset(asset: AuthorizedRuntimeAsset): boolean {
  return (
    UUID_PATTERN.test(asset.assetId) &&
    (asset.assetIntent === "hero" || asset.assetIntent === "gallery") &&
    (asset.assetIntent !== "gallery" || (asset.displayOrder !== null && Number.isInteger(asset.displayOrder) && asset.displayOrder >= 0 && asset.displayOrder < 24)) &&
    asset.approvedAlt !== null &&
    asset.approvedAlt.trim().length > 0 &&
    asset.approvedAlt.length <= 300 &&
    asset.purpose === "invitation" &&
    typeof asset.usageConsentAt === "string" &&
    !Number.isNaN(Date.parse(asset.usageConsentAt))
  );
}

function toDraftAssets(assets: readonly AuthorizedRuntimeAsset[]): SharedRuntimeDraftAsset[] {
  return [...assets]
    .sort((left, right) => {
      if (left.assetIntent === "hero" && right.assetIntent !== "hero") return -1;
      if (right.assetIntent === "hero" && left.assetIntent !== "hero") return 1;
      return (left.displayOrder ?? 0) - (right.displayOrder ?? 0);
    })
    .map((asset) => ({
    assetId: asset.assetId,
    role: asset.assetIntent as "hero" | "gallery",
    alt: asset.approvedAlt as string,
  }));
}

/**
 * Converts a validated, versioned project brief into a closed Shared Runtime
 * decision. It deliberately never forwards free text, URLs, CSS, JSX, or
 * storage paths. The caller persists only this result's serializable fields.
 */
export function resolveDesignPlan(input: {
  brief: DesignPlanBrief;
  capabilities: readonly string[];
  assets: readonly AuthorizedRuntimeAsset[];
}): ResolveDesignPlanResult {
  const resolvedDesign = resolveDesignConfig({ brief: input.brief });
  if (!resolvedDesign.ok) return resolvedDesign;

  if (!input.capabilities.every(isRuntimeCapability)) {
    return { ok: false, code: "INVALID_CAPABILITIES", error: "El proyecto contiene capacidades no compatibles con Shared Runtime." };
  }
  if (input.assets.length > 24 || input.assets.some((asset) => !isAuthorizedRuntimeAsset(asset))) {
    return { ok: false, code: "INVALID_ASSETS", error: "Los assets deben estar autorizados para uso en la invitación." };
  }

  const capabilities = RUNTIME_CAPABILITIES.filter((capability) => input.capabilities.includes(capability));
  const { config, designPreferences } = resolvedDesign.data;

  return {
    ok: true,
    data: {
      key: config.plan.key,
      layoutKey: config.composition.layoutKey,
      variants: config.composition.variants,
      themeTokens: {
        colorPalette: config.theme.colorPalette,
        typography: config.theme.typography,
      },
      designPreferences,
      revision: 1,
      capabilities,
      assets: toDraftAssets(input.assets),
      provenance: {
        source: "approved-runtime-brief",
        // `project_briefs.revision` starts at zero, while the published
        // runtime contract requires a positive source revision.
        sourceRevision: input.brief.revision + 1,
        briefDefinitionId: resolvedDesign.data.briefDefinitionId,
        briefDefinitionVersion: resolvedDesign.data.briefDefinitionVersion,
      },
    },
  };
}
