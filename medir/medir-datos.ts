import "server-only";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "@/invitations/runtime/compileRuntimeConfig";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { templateDefinitions } from "@/invitations/templates/registry";
import { vinoEditorialFixtureInput } from "@/invitations/templates/vino-editorial/v1/fixtures";
import { hiloAzulFixtureInput } from "@/invitations/templates/hilo-azul/v1/fixtures";
import { vitralFixtureInput } from "@/invitations/templates/vitral/v1/fixtures";
import { jardinDePapelFixtureInput } from "@/invitations/templates/jardin-de-papel/v1/fixtures";
import { daliaCoralFixtureInput } from "@/invitations/templates/dalia-coral/v1/fixtures";
import { olivoFixtureInput } from "@/invitations/templates/olivo/v1/fixtures";
const inputs: Record<string, (r?: boolean) => unknown> = { "vino-editorial": vinoEditorialFixtureInput, "hilo-azul": hiloAzulFixtureInput, vitral: vitralFixtureInput, "jardin-de-papel": jardinDePapelFixtureInput, "dalia-coral": daliaCoralFixtureInput, olivo: olivoFixtureInput };
export function medir(id: string) {
  const definition = templateDefinitions.find((d) => d.release.implementationKey === id)!;
  const compiled = compileRuntimeConfig({ release: definition.release, sources: inputs[id]() } as CompileRuntimeConfigInput) as any;
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  const published = definition.documentSchema.published.parse({ ...compiled.data, assets: compiled.data.assets.map(({ assetId, ...a }: any) => ({ ...a, path: `runtime/11111111-1111-4111-8111-111111111111/${assetId}.webp` })) }) as any;
  return renderRuntimeConfig({ config: published, assets: published.assets.map((a: any) => ({ ...a, src: "/invitation-releases/dalia-coral/v1/foto.webp" })) });
}
