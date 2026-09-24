import {
  ProjectBriefContentSchemaV1Strict,
  ProjectBriefContentSchemaV2,
  ProjectBriefContentSchemaV3,
  resolveDefinition,
  validateBriefSave,
} from "@/lib/project-brief/definition";
import {
  RUNTIME_CAPABILITIES,
  type RuntimeCapability,
  type SharedRuntimeDraftAsset,
  type SharedRuntimeThemeTokens,
  type SharedRuntimeVariants,
  type SharedRuntimeDesignPlanKey,
  type SharedRuntimeLayoutKey,
} from "./types";
import { getSharedRuntimeLayout } from "./layouts/catalog";

export type DesignPlanBrief = {
  definitionId: string;
  definitionVersion: number;
  revision: number;
  title: string | null;
  summary: string | null;
  content: Record<string, unknown>;
};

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

function choices(input: {
  garden: boolean;
  palette?: readonly string[];
  colorPalette?: SharedRuntimeThemeTokens["colorPalette"];
  typography?: string;
  mood: "romantic" | "editorial" | "celebratory";
}): Pick<ResolvedDesignPlan, "key" | "layoutKey" | "variants" | "themeTokens" | "designPreferences"> {
  const layoutKey: SharedRuntimeLayoutKey = input.garden ? "garden-editorial" : "portrait-ceremony";
  const layout = getSharedRuntimeLayout(layoutKey);
  const palette = input.palette ?? [];
  const colorPalette: SharedRuntimeThemeTokens["colorPalette"] = input.colorPalette ?? (palette.includes("jewel") || palette.includes("vibrantes")
    ? "midnight-lilac"
    : palette.includes("tierra")
      ? "sage-rose"
      : "ivory-gold");
  const typography: SharedRuntimeThemeTokens["typography"] = input.typography === "script" || input.typography === "clasica" || input.typography === "elegante"
    ? "serif-script"
    : "serif-sans";

  return {
    key: layout.designPlanKey,
    layoutKey,
    variants: layout.variants,
    themeTokens: { colorPalette, typography },
    designPreferences: {
      mood: input.mood,
      density: input.garden ? "balanced" as const : "airy" as const,
      motion: "subtle" as const,
    },
  };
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
  const definition = resolveDefinition(input.brief.definitionId, input.brief.definitionVersion);
  if (!definition) {
    return { ok: false, code: "UNSUPPORTED_BRIEF", error: "La definición del brief no está disponible." };
  }
  if (!Number.isInteger(input.brief.revision) || input.brief.revision < 0) {
    return { ok: false, code: "INVALID_BRIEF", error: "La revisión del brief es inválida." };
  }

  const content = { title: input.brief.title ?? "", summary: input.brief.summary ?? "", ...input.brief.content };
  if (!validateBriefSave(content, definition).valid) {
    return { ok: false, code: "INVALID_BRIEF", error: "El brief no cumple su definición registrada." };
  }

  if (!input.capabilities.every(isRuntimeCapability)) {
    return { ok: false, code: "INVALID_CAPABILITIES", error: "El proyecto contiene capacidades no compatibles con Shared Runtime." };
  }
  if (input.assets.length > 24 || input.assets.some((asset) => !isAuthorizedRuntimeAsset(asset))) {
    return { ok: false, code: "INVALID_ASSETS", error: "Los assets deben estar autorizados para uso en la invitación." };
  }

  const capabilities = RUNTIME_CAPABILITIES.filter((capability) => input.capabilities.includes(capability));
  let resolved: ReturnType<typeof choices>;
  if (definition.id === "brief-v1") {
    const parsed = ProjectBriefContentSchemaV1Strict.safeParse(content);
    if (!parsed.success) return { ok: false, code: "INVALID_BRIEF", error: "El brief v1 es inválido." };
    resolved = choices({ garden: false, mood: "celebratory" });
  } else if (definition.id === "brief-v2") {
    const parsed = ProjectBriefContentSchemaV2.safeParse(content);
    if (!parsed.success) return { ok: false, code: "INVALID_BRIEF", error: "El brief v2 es inválido." };
    const preferences = parsed.data.visualPreferences ?? [];
    const garden = preferences.some((value) => ["floral", "rustico", "bohemio"].includes(value));
    const mood = preferences.includes("romantico") ? "romantic" : preferences.some((value) => ["minimalista", "moderno", "vintage"].includes(value)) ? "editorial" : "celebratory";
    resolved = choices({ garden, palette: parsed.data.palette, typography: parsed.data.typography, mood });
  } else {
    const parsed = ProjectBriefContentSchemaV3.safeParse(content);
    if (!parsed.success) return { ok: false, code: "INVALID_BRIEF", error: "El brief v3 es inválido." };
    const garden = parsed.data.world === "jardin_encantado";
    const mood = parsed.data.sensations.includes("delicada") || parsed.data.sensations.includes("intima")
      ? "romantic"
      : parsed.data.sensations.includes("moderna") || parsed.data.world === "tierra_editorial" || parsed.data.world === "noche_de_gala"
        ? "editorial"
        : "celebratory";
    const colorPalette = parsed.data.world === "cielo_de_ensueno" || parsed.data.world === "noche_de_gala"
      ? "midnight-lilac"
      : parsed.data.world === "jardin_encantado" || parsed.data.world === "tierra_editorial"
        ? "sage-rose"
        : "ivory-gold";
    resolved = choices({ garden, colorPalette, mood });
  }

  return {
    ok: true,
    data: {
      ...resolved,
      revision: 1,
      capabilities,
      assets: toDraftAssets(input.assets),
      provenance: {
        source: "approved-runtime-brief",
        // `project_briefs.revision` starts at zero, while the published
        // runtime contract requires a positive source revision.
        sourceRevision: input.brief.revision + 1,
        briefDefinitionId: definition.id,
        briefDefinitionVersion: definition.version,
      },
    },
  };
}
