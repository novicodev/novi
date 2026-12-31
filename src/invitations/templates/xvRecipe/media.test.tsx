import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "@/invitations/runtime/compileRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { PublishedInvitationDataSchema, RuntimeDraftDocumentSchema } from "@/invitations/runtime/schema";
import { daliaCoralFixtureInput } from "../dalia-coral/v1/fixtures";
import { zapatillaDeCristalFixtureInput } from "../zapatilla-de-cristal/v1/fixtures";
import { hiloAzulFixtureInput } from "../hilo-azul/v1/fixtures";
import { jardinDePapelFixtureInput } from "../jardin-de-papel/v1/fixtures";
import { vitralFixtureInput } from "../vitral/v1/fixtures";
import { isProductionTemplate, templateDefinitions } from "../registry";
import { XV_GALLERY_MAX } from "./schema";

const templates = [["hilo-azul", hiloAzulFixtureInput], ["vitral", vitralFixtureInput], ["jardin-de-papel", jardinDePapelFixtureInput], ["dalia-coral", daliaCoralFixtureInput], ["zapatilla-de-cristal", zapatillaDeCristalFixtureInput]] as const;
type Input = ReturnType<typeof vitralFixtureInput>;
const uuid = (n: number) => `99999999-9999-4999-8999-${String(n).padStart(12, "0")}`;

/** The order of `template` with the extras it bought and the files the operator classified. */
function order(source: () => unknown, { extras = ["gallery", "music"] as Array<"gallery" | "music">, photos = 3, song = true } = {}) {
  const input = source() as Input, base = input.assets[0];
  return {
    ...input,
    commercialAccess: resolveCommercialAccess({ projectGrants: extras.map((entitlement) => ({ entitlement, source: "addon" as const })) }),
    ...(song ? { music: { title: "Vals sintético", artist: "Orquesta de prueba" } } : {}),
    assets: [
      base,
      ...Array.from({ length: photos }, (_, i) => ({ ...base, assetId: uuid(i + 1), intent: "gallery" as const, alt: `Foto sintética ${i + 1}` })),
      ...(song ? [{ ...base, assetId: uuid(99), intent: "audio" as const, alt: "Vals sintético" }] : []),
    ].map((asset, order) => ({ ...asset, order })),
  } satisfies Input;
}
const compile = (input: Input) => compileRuntimeConfig({ release: input.settings.release, sources: input } as unknown as CompileRuntimeConfigInput);

describe.each(templates)("music and gallery in %s", (_slug, source) => {
  it("reach the published invitation, photos in their order and the song by its name", async () => {
    const compiled = compile(order(source));
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    const draft = RuntimeDraftDocumentSchema.parse(compiled.data) as unknown as { assets: Array<{ assetId: string; role: string }> };
    expect(draft.assets.map(({ role }) => role)).toEqual(["hero", "gallery", "gallery", "gallery", "audio"]);

    const published = PublishedInvitationDataSchema.parse({ ...draft, assets: draft.assets.map(({ assetId, ...asset }) => ({ ...asset, path: `runtime/11111111-1111-4111-8111-111111111111/${assetId}.${asset.role === "audio" ? "mp3" : "webp"}` })) });
    const assets = (published as { assets: Array<{ path: string; role: "hero" | "gallery" | "audio"; alt: string }> }).assets.map((asset) => ({ ...asset, src: `/${asset.path}` }));
    const html = renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: published as Parameters<typeof renderRuntimeConfig>[0]["config"], assets }) }));
    expect(html).toContain('data-scene="gallery"');
    expect([...html.matchAll(/aria-label="Ampliar: ([^"]+)"/g)].map((match) => match[1])).toEqual(["Foto sintética 1", "Foto sintética 2", "Foto sintética 3"]);
    expect(html).toContain("Escuchar la canción: Vals sintético, de Orquesta de prueba");
    // Nothing plays or downloads by itself.
    expect(html).toMatch(/<audio[^>]* preload="none"/);
    expect(html).not.toMatch(/autoplay/i);
  });

  it("leave no trace when the order did not buy them, even with files classified", async () => {
    const compiled = compile(order(source, { extras: [] }));
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    const draft = compiled.data as unknown as { assets: Array<{ role: string }>; capabilities: Record<string, unknown> };
    expect(draft.assets.map(({ role }) => role)).toEqual(["hero"]);
    expect(draft.capabilities).not.toHaveProperty("music");
  });

  it("say what is missing instead of publishing them empty", () => {
    const error = (options: Parameters<typeof order>[1]) => { const result = compile(order(source, options)); return result.ok ? "" : result.errors.map(({ message }) => message).join(" "); };
    expect(error({ photos: 0 })).toMatch(/galería está contratada y no tiene fotos/);
    expect(error({ song: false })).toMatch(/falta la canción/);
    expect(error({ photos: XV_GALLERY_MAX + 1 })).toMatch(new RegExp(`hasta ${XV_GALLERY_MAX} fotos`));
    expect(error({ photos: XV_GALLERY_MAX })).toBe("");
  });

  it("still rejects the animated envelope", () => {
    const input = order(source);
    expect(compile({ ...input, commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
  });
});

it.each(templates)("%s declares both extras, so an order can be confirmed with them", (slug) => {
  const definition = templateDefinitions.filter(isProductionTemplate).find(({ release }) => release.implementationKey === slug)!;
  expect(definition.production.supportedCapabilities).toEqual(expect.arrayContaining(["music", "gallery"]));
  expect(definition.production.supportedCapabilities).not.toContain("envelope-motion");
});
