import { notFound } from "next/navigation";
import { samples } from "@/invitations/kit/scenes/samples";
import { weddingSamples } from "@/invitations/kit/scenes/weddingSamples";
import { withSignature } from "@/invitations/kit/signature/signature";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "@/invitations/runtime/compileRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { rosaFixtureInput } from "@/invitations/templates/rosa-ceremonial/v1/fixtures";
import { xvRomanticoFixtureInput } from "@/invitations/templates/xv-romantico/v1/fixtures";
import { luzDeGraciaFixtureInput } from "@/invitations/templates/luz-de-gracia/v1/fixtures";
import { vinoEditorialFixtureInput } from "@/invitations/templates/vino-editorial/v1/fixtures";
import { cuentoDeHadasFixtureInput } from "@/invitations/templates/cuento-de-hadas/v1/fixtures";
import { hiloAbundantFixture, hiloFixture, hiloReducedFixture } from "@/invitations/templates/hilo-azul/v1/fixtures";
import Hilo from "@/invitations/templates/hilo-azul/v1/Invitation";
import Vitral from "@/invitations/templates/vitral/v1/Invitation";
import Jardin from "@/invitations/templates/jardin-de-papel/v1/Invitation";
import Dalia from "@/invitations/templates/dalia-coral/v1/Invitation";
import Olivo from "@/invitations/templates/olivo/v1/Invitation";
import { getTemplateDefinition } from "@/invitations/templates/registry";

const inputs: Record<string, (reduced?: boolean) => unknown> = { "rosa-ceremonial": rosaFixtureInput, "xv-romantico": xvRomanticoFixtureInput, "luz-de-gracia": luzDeGraciaFixtureInput, "vino-editorial": vinoEditorialFixtureInput, "cuento-de-hadas": cuentoDeHadasFixtureInput };
const scenes: Record<string, (props: { data: never }) => React.ReactNode> = { "hilo-azul": Hilo, vitral: Vitral, "jardin-de-papel": Jardin, "dalia-coral": Dalia, olivo: Olivo };
const hilo: Record<string, unknown> = { normal: hiloFixture, completo: hiloAbundantFixture, largo: hiloAbundantFixture, minimo: hiloReducedFixture };
const novi = { payload: { version: 1, source: "invitation-token" }, fallback: "generic" };

export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ caso?: string; canal?: string; firma?: string }> }) {
  if (process.env.VERCEL_ENV !== "preview") notFound();
  const { slug } = await params, { caso = "normal", canal, firma } = await searchParams;
  const turn = (data: { capabilities: object }) => {
    const signed = withSignature(data, firma !== "0");
    if (canal !== "novi") return signed as never;
    const { whatsappRsvp: _, ...rest } = signed.capabilities as Record<string, unknown>;
    return { ...signed, capabilities: { ...rest, noviRsvp: novi } } as never;
  };
  if (scenes[slug]) { const Scene = scenes[slug]; return <Scene data={turn((slug === "hilo-azul" ? hilo : slug === "olivo" ? weddingSamples : samples)[caso] as never)} />; }
  const compiled = compileRuntimeConfig({ release: getTemplateDefinition({ implementationKey: slug, version: 1 } as never)!.release, sources: inputs[slug](caso === "minimo") } as CompileRuntimeConfigInput);
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  return <InvitationRuntime data={turn(renderRuntimeConfig({ config: compiled.data, assets: [] } as never) as never)} />;
}
