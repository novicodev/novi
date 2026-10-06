import {
  ProjectBriefContentSchemaV1Strict,
  ProjectBriefContentSchemaV2,
  ProjectBriefContentSchemaV3,
  resolveDefinition,
  validateBriefSave,
} from "@/lib/project-brief/definition";
import type { DesignConfig } from "./invitationConfigV1";
import { getSharedRuntimeLayout } from "./layouts/catalog";
import type { SharedRuntimeThemeTokens } from "./types";

export type DesignConfigBrief = {
  definitionId: string;
  definitionVersion: number;
  revision: number;
  title: string | null;
  summary: string | null;
  content: Record<string, unknown>;
};

type DesignPreferences = {
  mood: "romantic" | "editorial" | "celebratory";
  density: "airy" | "balanced";
  motion: "none" | "subtle";
};

export type ResolvedDesignConfig = {
  config: DesignConfig;
  designPreferences: DesignPreferences;
  briefDefinitionId: string;
  briefDefinitionVersion: number;
  /** Private compiler input; never serialized into InvitationConfigV1. */
  visualWorld?: string;
};

export type ResolveDesignConfigResult =
  | { ok: true; data: ResolvedDesignConfig }
  | { ok: false; code: "INVALID_BRIEF" | "UNSUPPORTED_BRIEF"; error: string };

function choices(input: {
  garden: boolean;
  palette?: readonly string[];
  colorPalette?: SharedRuntimeThemeTokens["colorPalette"];
  typography?: string;
  mood: DesignPreferences["mood"];
}): Pick<ResolvedDesignConfig, "config" | "designPreferences"> {
  const layoutKey = input.garden ? "garden-editorial" : "portrait-ceremony";
  const layout = getSharedRuntimeLayout(layoutKey);
  const palette = input.palette ?? [];
  const colorPalette = input.colorPalette ?? (
    palette.includes("jewel") || palette.includes("vibrantes")
      ? "midnight-lilac"
      : palette.includes("tierra")
        ? "sage-rose"
        : "ivory-gold"
  );
  const typography = input.typography === "script"
    || input.typography === "clasica"
    || input.typography === "elegante"
    ? "serif-script"
    : "serif-sans";
  const decorations: DesignConfig["decorations"] = input.garden
    ? [
        { assetKey: "watercolor-wash-v1", placement: "background-texture" },
        { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
        { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
        { assetKey: "champagne-star-ornament-v1", placement: "section-ornament" },
      ]
    : [
        { assetKey: "gardenia-corners-v1", placement: "hero-corners" },
        { assetKey: "champagne-arc-divider-v1", placement: "section-divider" },
      ];

  return {
    config: {
      plan: { key: layout.designPlanKey, revision: 1 },
      composition: {
        layoutKey,
        variants: layout.variants,
        heroFocalPoint: layout.visualPreset.heroFocalPoint,
      },
      theme: { colorPalette, typography },
      decorations,
    },
    designPreferences: {
      mood: input.mood,
      density: input.garden ? "balanced" : "airy",
      motion: "subtle",
    },
  };
}

/**
 * Resolves only closed design decisions from a registered brief definition.
 * Raw prose and references remain private and never become presentation input.
 */
export function resolveDesignConfig(input: {
  brief: DesignConfigBrief;
}): ResolveDesignConfigResult {
  const definition = resolveDefinition(input.brief.definitionId, input.brief.definitionVersion);
  if (!definition) {
    return {
      ok: false,
      code: "UNSUPPORTED_BRIEF",
      error: "La definición del brief no está disponible.",
    };
  }
  if (!Number.isInteger(input.brief.revision) || input.brief.revision < 0) {
    return { ok: false, code: "INVALID_BRIEF", error: "La revisión del brief es inválida." };
  }

  const content = {
    title: input.brief.title ?? "",
    summary: input.brief.summary ?? "",
    ...input.brief.content,
  };
  if (!validateBriefSave(content, definition).valid) {
    return {
      ok: false,
      code: "INVALID_BRIEF",
      error: "El brief no cumple su definición registrada.",
    };
  }

  let resolved: Pick<ResolvedDesignConfig, "config" | "designPreferences">;
  let visualWorld: string | undefined;
  if (definition.id === "brief-v1") {
    const parsed = ProjectBriefContentSchemaV1Strict.safeParse(content);
    if (!parsed.success) {
      return { ok: false, code: "INVALID_BRIEF", error: "El brief v1 es inválido." };
    }
    resolved = choices({ garden: false, mood: "celebratory" });
  } else if (definition.id === "brief-v2") {
    const parsed = ProjectBriefContentSchemaV2.safeParse(content);
    if (!parsed.success) {
      return { ok: false, code: "INVALID_BRIEF", error: "El brief v2 es inválido." };
    }
    const preferences = parsed.data.visualPreferences ?? [];
    const garden = preferences.some((value) => ["floral", "rustico", "bohemio"].includes(value));
    const mood = preferences.includes("romantico")
      ? "romantic"
      : preferences.some((value) => ["minimalista", "moderno", "vintage"].includes(value))
        ? "editorial"
        : "celebratory";
    resolved = choices({
      garden,
      palette: parsed.data.palette,
      typography: parsed.data.typography,
      mood,
    });
  } else {
    const parsed = ProjectBriefContentSchemaV3.safeParse(content);
    if (!parsed.success) {
      return { ok: false, code: "INVALID_BRIEF", error: "El brief v3 es inválido." };
    }
    visualWorld = parsed.data.world;
    const garden = parsed.data.world === "jardin_encantado";
    const mood = parsed.data.sensations.includes("delicada")
      || parsed.data.sensations.includes("intima")
      ? "romantic"
      : parsed.data.sensations.includes("moderna")
        || parsed.data.world === "tierra_editorial"
        || parsed.data.world === "noche_de_gala"
        ? "editorial"
        : "celebratory";
    const colorPalette = parsed.data.world === "cielo_de_ensueno"
      || parsed.data.world === "noche_de_gala"
      ? "midnight-lilac"
      : parsed.data.world === "jardin_encantado"
        || parsed.data.world === "tierra_editorial"
        ? "sage-rose"
        : "ivory-gold";
    resolved = choices({ garden, colorPalette, mood });
  }

  return {
    ok: true,
    data: {
      ...resolved,
      briefDefinitionId: definition.id,
      briefDefinitionVersion: definition.version,
      ...(visualWorld ? { visualWorld } : {}),
    },
  };
}
