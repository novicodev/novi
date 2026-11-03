import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { AuthoredRuntimeDraftSchema, AuthoredRuntimePublishedSchema } from "@/invitations/runtime/authoredConfig";
import { InvitationRuntime } from "@/invitations/runtime/InvitationRuntime";
import { LegacyPublishedInvitationDataSchema, PublishedInvitationDataSchema } from "@/invitations/runtime/schema";
import { renderRuntimeConfig } from "@/invitations/runtime/renderRuntimeConfig";
import { compileLuz } from "./compile";
import { luzDeGraciaFixtureInput } from "./fixtures";
import { LuzDraftSchema } from "./schema";
vi.mock("server-only", () => ({}));

export function candidate(reduced = false) {
  const result = compileLuz(luzDeGraciaFixtureInput(reduced));
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return LuzDraftSchema.parse(result.data);
}

describe("Luz de Gracia release boundaries", () => {
  it.each([false, true])("retains the compiled snapshot reduced=%s", async (reduced) => {
    await expect(JSON.stringify(candidate(reduced), null, 2) + "\n")
      .toMatchFileSnapshot(`../../../../../tests/fixtures/runtime/luz-${reduced ? "b" : "a"}.json`);
  });

  it.each([false, true])("renders the identical JSX for draft and public projections reduced=%s", async (reduced) => {
    const draft = candidate(reduced);
    const publicDocument = { ...draft, assets: [] };
    expect(PublishedInvitationDataSchema.safeParse(publicDocument).success).toBe(true);
    const data = renderRuntimeConfig({ config: draft, assets: [] });
    const markup = renderToStaticMarkup(await InvitationRuntime({ data }));
    expect(markup).toContain('data-release="luz-de-gracia@1"');
    expect(markup).toContain("Primera Comunión");
    expect(markup).toContain("María Isabella");
    expect(markup).toContain("Capilla de la Luz");
    // Release-owned decorative backgrounds are allowed; client photographs remain absent.
    expect(markup.match(/<img\b/g)).toHaveLength(2);
    expect(markup).toContain("hero-arco-acuarela-v1.webp");
    expect(markup).toContain('alt=""');
    expect(markup).toContain("comunion-acuarela-v1.webp");
    expect(markup).not.toContain("storage/v1/object");
    expect(markup).not.toContain("wa.me");
    expect(markup).not.toContain("Elegir este diseño");
    expect(renderToStaticMarkup(await InvitationRuntime({
      data: renderRuntimeConfig({ config: publicDocument, assets: [] }),
    }))).toBe(markup);
    if (reduced) {
      expect(markup).not.toContain("Los Olivos");
      expect(markup).not.toContain("Con alegría en mi corazón");
      expect(markup).not.toContain('data-beat="welcome"');
      expect(markup).not.toContain('data-beat="reception"');
      expect(markup).not.toContain('data-beat="details"');
      expect(markup).not.toContain('data-sequence="ceremonial"');
      expect(markup).toContain("María Isabella de los Ángeles");
      expect(markup).toContain("longName");
    } else {
      expect(markup).toContain("Los Olivos");
      expect(markup).toContain("Con alegría en mi corazón, quiero compartir contigo este día tan especial.");
      expect(markup).toContain('data-sequence="ceremonial"');
    }
  });

  it.each(["ceremony", "reception"] as const)("renders the complete invitation with only %s", async (kind) => {
    const source = luzDeGraciaFixtureInput();
    const result = compileLuz({ ...source, facts: { ...source.facts, [kind === "ceremony" ? "reception" : "ceremony"]: undefined } });
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    const expected = kind === "ceremony" ? "2027-05-23T10:00:00-05:00" : "2027-05-23T12:30:00-05:00";
    expect(result.data.publicFacts.event.startsAt).toBe(expected);
    const markup = renderToStaticMarkup(await InvitationRuntime({ data: renderRuntimeConfig({ config: result.data, assets: [] }) }));
    expect(markup).toContain(expected);
    expect(markup).toContain(kind === "ceremony" ? "Mi Primera Comunión" : "Celebremos juntos");
    expect(markup).not.toContain(kind === "ceremony" ? "Celebremos juntos" : "Mi Primera Comunión");
    expect(markup).not.toContain(kind === "ceremony" ? "Salón Los Olivos" : "Capilla de la Luz");
    expect(markup).toContain("Faltan");
  });

  it("fails closed for unknown releases, design options and asset reference phases", () => {
    const draft = candidate();
    for (const release of [
      { implementationKey: "luz-de-gracia", version: 2 },
      { implementationKey: "unknown", version: 1 },
    ]) {
      expect(AuthoredRuntimeDraftSchema.safeParse({ ...draft, release }).success).toBe(false);
      expect(AuthoredRuntimePublishedSchema.safeParse({ ...draft, release }).success).toBe(false);
      expect(PublishedInvitationDataSchema.safeParse({ ...draft, release }).success).toBe(false);
    }
    expect(AuthoredRuntimePublishedSchema.safeParse({
      ...draft,
      assets: [{ assetId: crypto.randomUUID(), role: "hero", alt: "test" }],
    }).success).toBe(false);
    expect(AuthoredRuntimeDraftSchema.safeParse({
      ...draft,
      assets: [{ path: "runtime/secret.jpg", role: "hero", alt: "test" }],
    }).success).toBe(false);
  });

  it("never accepts a legacy-shaped payload under the First Communion release identity", () => {
    const legacy = {
      release: { implementationKey: "luz-de-gracia", version: 1 },
      event: { slug: "luz-legacy", name: "Synthetic", type: "other", startsAt: "2027-05-23T10:00:00-05:00", timeZone: "America/Bogota", venue: { name: "Test", address: "Test" } },
      content: { hero: { title: "Synthetic", protagonist: "Synthetic" }, invitation: { paragraphs: [] }, details: [] },
      capabilities: [], assets: [], rsvp: null, music: null,
    };
    expect(LegacyPublishedInvitationDataSchema.safeParse(legacy).success).toBe(false);
    expect(PublishedInvitationDataSchema.safeParse(legacy).success).toBe(false);
  });

  it("keeps release metadata serializable and free of server compilation", async () => {
    const manifest = await import("./manifest");
    expect(manifest.luzDeGraciaManifest.release).toEqual({ implementationKey: "luz-de-gracia", version: 1 });
    expect(manifest.luzDeGraciaManifest.artwork.provenance).toContain("issue 314");
    expect(JSON.stringify(manifest.luzDeGraciaManifest)).not.toContain("compile");
  });

  it("ships the licensed fonts and original Novi artwork", async () => {
    const base = "public/invitation-releases/luz-de-gracia/v1";
    for (const font of ["cormorantgaramond", "dmsans"]) {
      expect(readFileSync(`${base}/fonts/${font}.ttf`).byteLength).toBeGreaterThan(20_000);
      expect(readFileSync(`${base}/fonts/${font}-OFL.txt`, "utf8")).toContain("SIL OPEN FONT LICENSE");
    }
    const artwork = readFileSync(`${base}/luz-arco.svg`, "utf8");
    expect(artwork).toContain("<svg");
    expect(artwork).toContain("#B79A60");
    const manifest = await import("./manifest");
    expect(manifest.luzDeGraciaManifest.artwork.source).toBe("/invitation-releases/luz-de-gracia/v1/hero-arco-acuarela-v1.webp");
  });

  it("keeps the Reveal class global so CSS Modules can reveal below-fold sections", () => {
    const css = readFileSync("src/invitations/templates/luz-de-gracia/v1/Invitation.module.css", "utf8");
    expect(css).toContain("[data-reveal]:global(.is-visible)");
    expect(css).toContain("@media (scripting: enabled)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});
