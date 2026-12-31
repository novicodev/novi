import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "@/invitations/runtime/compileRuntimeConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { fieldSchema } from "@/lib/onboarding/answersSchema";
import { buildCorrectedEventState } from "@/lib/onboarding/correction";
import { getEventFormDefinition } from "@/lib/onboarding/registry";
import { cuentoDeHadasFixtureInput } from "./cuento-de-hadas/v1/fixtures";
import { getTemplateDefinition } from "./registry";
import { rosaFixtureInput } from "./rosa-ceremonial/v1/fixtures";
import { sharedRuntimeFixtureInput } from "./shared-runtime/v1/fixtures";
import { vinoEditorialFixtureInput } from "./vino-editorial/v1/fixtures";
import { xvRomanticoFixtureInput } from "./xv-romantico/v1/fixtures";

vi.mock("server-only", () => ({}));

/** Every release that shows the XV reserved colors, with an invented order. */
const releases = [
  ["shared-runtime", sharedRuntimeFixtureInput],
  ["xv-romantico", xvRomanticoFixtureInput],
  ["rosa-ceremonial", rosaFixtureInput],
  ["cuento-de-hadas", cuentoDeHadasFixtureInput],
  ["vino-editorial", vinoEditorialFixtureInput],
] as const;

const names = { white: "blanco", gold: "dorado", pink: "rosado", black: "negro", red: "rojo", blue: "azul" } as const;
type Color = keyof typeof names;

const field = getEventFormDefinition("xv").sections.flatMap((section) => section.fields).find(({ id }) => id === "xvReservedColors")!;
const offered = field.options!.map((option) => option.value as Color);

/** Same path as an order: form value, server correction, compiler, published page. */
async function invitation(key: (typeof releases)[number][0], fixture: (typeof releases)[number][1], selected: readonly Color[]) {
  const { release, documentSchema } = getTemplateDefinition({ implementationKey: key, version: 1 })!;
  const sources = fixture();
  const answer = fieldSchema(field).parse(selected.join("|")) as string;
  const { form_answers: correctedAnswers } = buildCorrectedEventState({
    eventType: "xv",
    templateKey: null,
    answers: {
      ...sources.correctedAnswers,
      ...(selected.length ? { xvHasReservedColors: "yes", xvReservedColors: answer } : { xvHasReservedColors: "no" }),
    },
    eventIdentity: { name: sources.event.name, slug: sources.event.slug },
    capabilities: sources.commercialAccess.onboardingCapabilities,
    catalogDesignId: key,
  });
  const compiled = compileRuntimeConfig({ release, sources: { ...sources, correctedAnswers } } as CompileRuntimeConfigInput);
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  const draft = compiled.data as unknown as { assets: Array<{ assetId: string }>; content: { details: { reservedColors?: { tokens: string[] } } } };
  const published = documentSchema.published.parse({
    ...draft,
    assets: draft.assets.map(({ assetId, ...asset }) => ({ ...asset, path: `runtime/11111111-1111-4111-8111-111111111111/${assetId}.webp` })),
  }) as Parameters<typeof renderRuntimeConfig>[0]["config"];
  const assets = (published as { assets: Array<{ path: string; role: "hero" | "gallery" | "decoration"; alt: string }> }).assets
    .map((asset) => ({ ...asset, src: `/${asset.path}` }));
  const markup = renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: published, assets }) }));
  const [, section] = markup.split("Colores reservados");
  return { tokens: draft.content.details.reservedColors?.tokens, section: section?.replace(/<[^>]*>/g, " ").toLowerCase() };
}

describe.each(releases)("reserved colors in %s", (key, fixture) => {
  it.each([
    [1, ["gold"]],
    [2, ["white", "gold"]],
    [3, ["black", "pink", "gold"]],
    [offered.length, offered],
  ] as Array<[number, Color[]]>)("shows the %i colors chosen in the form", async (_count, selected) => {
    const { tokens, section } = await invitation(key, fixture, selected);
    expect(tokens).toEqual(selected);
    for (const color of selected) expect(section).toContain(names[color]);
  });

  it("shows no section when the client reserves none", async () => {
    expect(await invitation(key, fixture, [])).toEqual({ tokens: undefined, section: undefined });
  });
});
