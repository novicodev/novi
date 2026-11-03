import { luzDeGraciaFixtureInput } from "../templates/luz-de-gracia/v1/fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { rosaFixtureInput } from "../templates/rosa-ceremonial/v1/fixtures";
import { compileRuntimeConfig, type CompileRuntimeConfigInput } from "./compileRuntimeConfig";
import { InvitationRuntime } from "./InvitationRuntime";
import { renderRuntimeConfig } from "./renderRuntimeConfig";

vi.mock("server-only", () => ({}));

describe("versioned template compilation", () => {
  it.each([
    { implementationKey: "rosa-ceremonial", version: 2 },
    { implementationKey: "unknown", version: 1 },
    { implementationKey: "constructor", version: 1 },
  ])("rejects an unregistered release %j without selecting the current version", (release) => {
    const result = compileRuntimeConfig({ release, sources: rosaFixtureInput() } as CompileRuntimeConfigInput);
    expect(result).toMatchObject({ ok: false, errors: [{ code: "INVALID_OUTPUT" }] });
  });

  it("does not route Rosa sources into the Shared compiler", () => {
    const input = { release: { implementationKey: "shared-runtime", version: 1 }, sources: rosaFixtureInput() };
    expect(compileRuntimeConfig(input as CompileRuntimeConfigInput)).toMatchObject({ ok: false });
  });

  it("renders independent instances concurrently without mutating canonical inputs", async () => {
    const sources = [rosaFixtureInput(), rosaFixtureInput(true)];
    const before = structuredClone(sources);
    const markup = await Promise.all(sources.map(async (source) => {
      const result = compileRuntimeConfig({ release: source.settings.release, sources: source });
      if (!result.ok) throw new Error(JSON.stringify(result.errors));
      return renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: result.data, assets: [] }) }));
    }));
    expect(sources).toEqual(before);
    for (const [index, other] of [[0, 1], [1, 0]]) {
      expect(markup[index]).toContain(String(sources[index].correctedAnswers.xvDisplayName));
      expect(markup[index]).not.toContain(String(sources[other].correctedAnswers.xvDisplayName));
      expect(markup[index]).toContain('data-release="rosa-ceremonial@1"');
    }
    expect(markup[0]).not.toBe(markup[1]);
    expect(markup[0]).toContain("--rosa-paper:#fffaf5");
    expect(markup[1]).toContain("--rosa-paper:#fffaf0");
  });
});

it("routes the exact Luz recipe through the existing runtime compiler", () => {
  const sources = luzDeGraciaFixtureInput();
  const result = compileRuntimeConfig({ release: sources.settings.release, sources });
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.data.publicFacts.event.type).toBe("first-communion");
});
