import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { withSignature } from "@/invitations/kit/signature/signature";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "@/invitations/runtime/compileRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { PublishedInvitationDataSchema, RuntimeDraftDocumentSchema } from "@/invitations/runtime/schema";
import { defaultProductionSettings, PrivateProductionSettingsSchema, resolveProductionRecipe } from "@/invitations/runtime/productionSettings";
import { templateBuilders } from "./builders";
import { cuentoDeHadasFixtureInput } from "./cuento-de-hadas/v1/fixtures";
import { vinoEditorialFixtureInput } from "./vino-editorial/v1/fixtures";
import { hiloAzulFixtureInput } from "./hilo-azul/v1/fixtures";
import { luzDeGraciaFixtureInput } from "./luz-de-gracia/v1/fixtures";
import { rosaFixtureInput } from "./rosa-ceremonial/v1/fixtures";
import { sharedRuntimeFixtureInput } from "./shared-runtime/v1/fixtures";
import { xvRomanticoFixtureInput } from "./xv-romantico/v1/fixtures";
import { vitralFixtureInput } from "./vitral/v1/fixtures";
import { jardinDePapelFixtureInput } from "./jardin-de-papel/v1/fixtures";
import { daliaCoralFixtureInput } from "./dalia-coral/v1/fixtures";
import { olivoFixtureInput } from "./olivo/v1/fixtures";
import { azaharFixtureInput } from "./azahar/v1/fixtures";
import { nocheEncantadaFixtureInput } from "./noche-encantada/v1/fixtures";
import { getTemplateDefinition, isProductionTemplate, templateDefinitions, type RegisteredTemplateId } from "./registry";

vi.mock("server-only", () => ({}));

/** Every registered version must provide abundant and reduced fixtures. */
const fixtures = {
  "shared-runtime@1": sharedRuntimeFixtureInput,
  "xv-romantico@1": xvRomanticoFixtureInput,
  "rosa-ceremonial@1": rosaFixtureInput,
  "luz-de-gracia@1": luzDeGraciaFixtureInput,
  "cuento-de-hadas@1": cuentoDeHadasFixtureInput,
  "vino-editorial@1": vinoEditorialFixtureInput,
  "hilo-azul@1": hiloAzulFixtureInput,
  "vitral@1": vitralFixtureInput,
  "jardin-de-papel@1": jardinDePapelFixtureInput,
  "dalia-coral@1": daliaCoralFixtureInput,
  "olivo@1": olivoFixtureInput,
  "azahar@1": azaharFixtureInput,
  "noche-encantada@1": nocheEncantadaFixtureInput,
} satisfies Record<RegisteredTemplateId, (reduced?: boolean) => unknown>;

/** Opaque public paths, as written by publication; signed preview media uses the same projection. */
function publish(draft: { projectId?: string; assets: Array<{ assetId: string } & Record<string, unknown>> }) {
  return {
    ...draft,
    assets: draft.assets.map(({ assetId, ...asset }) => ({ ...asset, path: `runtime/11111111-1111-4111-8111-111111111111/${assetId}.webp` })),
  };
}

describe("template registry", () => {
  it("registers unique exact identities with a compiler for each", () => {
    const ids = templateDefinitions.map((definition) => definition.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const definition of templateDefinitions) {
      expect(definition.id).toBe(`${definition.release.implementationKey}@${definition.release.version}`);
      expect(getTemplateDefinition(definition.release)).toBe(definition);
      expect(templateBuilders[definition.id]).toBeDefined();
    }
    expect(Object.keys(templateBuilders).sort()).toEqual([...ids].sort());
  });

  it("keeps at most one production recipe per commercial design", () => {
    const keys = templateDefinitions.filter(isProductionTemplate).map((definition) => definition.release.implementationKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(templateDefinitions.filter(isProductionTemplate).map((definition) => [definition.id, definition] as const))(
    "%s defaults are valid confirmed settings",
    (_id, definition) => {
      const settings = defaultProductionSettings(definition);
      expect(PrivateProductionSettingsSchema.parse(settings)).toEqual(settings);
      expect(resolveProductionRecipe(definition.release.implementationKey, settings)).toEqual({ status: "ready", settings });
    },
  );

  describe.each(templateDefinitions.map((definition) => [definition.id, definition] as const))("%s", (id, definition) => {
    it.each([false, true])("parses its fixtures and renders reduced=%s", async (reduced) => {
      const sources = fixtures[id](reduced);
      const compiled = compileRuntimeConfig({ release: definition.release, sources } as CompileRuntimeConfigInput);
      if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));

      const draft = definition.documentSchema.draft.parse(compiled.data);
      expect(draft).toMatchObject({ release: definition.release });
      expect(RuntimeDraftDocumentSchema.safeParse(draft).success).toBe(true);

      const published = definition.documentSchema.published.parse(publish(compiled.data as Parameters<typeof publish>[0]));
      expect(PublishedInvitationDataSchema.safeParse(published).success).toBe(true);

      const assets = (published as { assets: Array<{ path: string; role: "hero" | "gallery" | "decoration"; alt: string }> }).assets
        .map((asset) => ({ ...asset, src: `/${asset.path}` }));
      const data = renderRuntimeConfig({ config: published as Parameters<typeof renderRuntimeConfig>[0]["config"], assets });
      const markup = renderToStaticMarkup(await InvitationRuntime({ data }));
      expect(markup).toMatch(new RegExp(`data-(?:runtime-)?release="${id}"`));

      expect(markup).not.toContain("data-signature");
      if (!isProductionTemplate(definition)) return;
      const signed = definition.documentSchema.published.parse(withSignature(published as { capabilities: object }, true));
      const closing = renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: signed as Parameters<typeof renderRuntimeConfig>[0]["config"], assets }) }));
      expect(closing.match(/data-signature=""/g)).toHaveLength(1);
      expect(closing).toContain(`utm_content=${definition.release.implementationKey}"`);
    });

    it("does not compile another template's sources", () => {
      const other = templateDefinitions.find((candidate) => candidate.id !== id && !templateBuilders[definition.id].accepts(fixtures[candidate.id]()));
      if (!other) return;
      const result = compileRuntimeConfig({ release: definition.release, sources: fixtures[other.id]() } as CompileRuntimeConfigInput);
      expect(result.ok).toBe(false);
    });
  });
});
