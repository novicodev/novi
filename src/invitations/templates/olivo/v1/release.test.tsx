import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { couple, readWeddingFacts, WEDDING_SCENES, weddingOrder, type WeddingData } from "@/invitations/kit/scenes/wedding";
import { weddingSamples as samples } from "@/invitations/kit/scenes/weddingSamples";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileOlivo } from "./compile";
import { olivoFixtureInput } from "./fixtures";
import { vitralFixtureInput } from "@/invitations/templates/vitral/v1/fixtures";
import Invitation from "./Invitation";

const html = (data: WeddingData) => renderToStaticMarkup(<Invitation data={data} />);
const read = (markup: string) => markup.replace(/<(p|button) [^>]*data-ending[^>]*>[^<]*<\/\1>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/[\s\u00a0]+/g, " ");
const text = (data: WeddingData) => read(html(data));
const withContent = (content: Partial<WeddingData["content"]>) => ({ ...samples.normal, content: { ...samples.normal.content, ...content } });
const compile = (reduced = false, answers: Record<string, unknown> = {}) => {
  const input = olivoFixtureInput(reduced), compiled = compileOlivo({ ...input, correctedAnswers: { ...input.correctedAnswers, ...answers } } as typeof input);
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  return { ...compiled.data, assets: [], guest: null } as unknown as WeddingData;
};

describe("Olivo release", () => {
  it("shows every answer of the wedding form, with its maps, its list and its confirmation", () => {
    const page = html(compile());
    for (const fact of ["Elena y Tomás", "13 de noviembre de 2027", "celebrarlo con la gente", "Marta y Juan, Rosa y Pedro", "parada de bus", "Ceremonia civil", "4:30", "Jardín Las Acacias", "Calle de muestra 9", "Recepción", "6:30", "Casa Alhelí", "Carrera de muestra 18", "Formal", "Vestido largo y corbata", "Blanco", "Dorado", "Oliva", "sin niños", "Gracias por pensar en nosotros", "Hay parqueadero", "23 de octubre"]) expect(read(page)).toContain(fact);
    expect(page.match(/Cómo llegar/g)).toHaveLength(2);
    for (const link of ["https://maps.app.goo.gl/MuestraRecepcion", "https://maps.google.com/?q=Medellin", "https://tienda.example/lista/elena-y-tomas", "https://wa.me/573000000000"]) expect(page).toContain(`href="${link}`);
  });
  it("leaves out the list when the couple changed their mind about the gifts", () => {
    expect(html(compile(false, { gifts: "cash_envelopes" }))).not.toMatch(/tienda\.example|Ver la lista/);
    expect(text(compile(false, { gifts: "none" }))).not.toMatch(/regalo|sobre\b/i);
  });
  it("does not take an XV order nor the animated envelope, which it does not show", () => {
    const input = olivoFixtureInput();
    expect(compileOlivo({ ...vitralFixtureInput(), settings: input.settings }).ok).toBe(false);
    expect(compileOlivo({ ...input, commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
  });
  it("ships every file its styles and its scenes ask for", () => {
    const from = (file: string) => readFileSync(join(__dirname, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), has = (path: string) => expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
    for (const [, path] of from("Invitation.module.css").matchAll(/url\("(\/[^"]+)"\)/g)) has(path);
    for (const name of ["grano", "borde-marfil", "borde-olivo", "borde-salvia", "rama-a", "rama-b", "cinta", "sello", "grabado-capilla", "grabado-arco", "grabado-mesa", "grabado-banca"]) has(`/invitation-releases/olivo/v1/${name}.webp`);
    for (const { assets } of Object.values(samples)) for (const { src } of assets) has(src.replace(/\?.*/, ""));
  });
});

describe("Olivo readable page", () => {
  it("leaves out whatever the couple did not answer", () => {
    const order = (data: WeddingData) => weddingOrder(readWeddingFacts(data));
    expect(order(samples.completo)).toEqual([...WEDDING_SCENES]);
    expect(order(samples.minimo)).toEqual(["cover", "date", "reception", "rsvp"]);
    expect(text(samples.minimo)).not.toMatch(/undefined|null|Cómo llegar|antes del/);
    expect(html({ ...samples.minimo, capabilities: {} })).not.toMatch(/wa\.me|<input|¿Nos acompañas\?/);
  });
  it("tells a religious ceremony from a civil one", () => {
    expect(text(samples.normal)).toContain("Ceremonia ");
    expect(text(samples.normal)).not.toContain("Ceremonia civil");
    expect(text(samples.completo)).toContain("Ceremonia civil");
  });
  it("says who invites once, even when they already wrote it", () => {
    const hosts = (value: string) => text(withContent({ hero: { ...samples.normal.content.hero, hosts: value } }));
    expect(hosts("Marta y Juan")).toContain("Invitan Marta y Juan");
    expect(hosts("Nos invitan Marta y Juan")).not.toContain("Invitan Nos");
  });
  it("welcomes the children, or explains that this time it is without them", () => {
    expect(text(samples.normal)).toContain("Esta vez celebramos sin niños");
    expect(text(samples.completo)).toContain("Los niños también están invitados");
    expect(text(withContent({ wedding: {} }))).not.toMatch(/niños/);
  });
  it("shows the photos and names the song only when the order has them", () => {
    expect(html(samples.completo).match(/aria-label="Ampliar: /g)).toHaveLength(8);
    expect(html(samples.completo)).toContain("Escuchar la canción: Vals de papel, de Novi");
    expect(html(samples.normal)).not.toMatch(/Ampliar|<audio|data-scene="gallery"/);
  });
  it("keeps for reading aloud what the sheets engrave", () => {
    expect(html(samples.normal)).toMatch(/<h1 data-spoken="">Elena y Tomás<\/h1>/);
    expect(html(samples.normal)).toMatch(/data-t="day" data-spoken="">13</);
    // The closed envelope repeats what the form already said.
    expect(html(samples.normal)).toMatch(/data-t="thanks" data-ending="" aria-hidden="true"/);
  });
});

it("reads the two names however they were written", () => {
  expect(couple("Elena y Tomás")).toEqual({ one: "Elena", joint: "y", two: "Tomás" });
  expect(couple("Luz & Leo")).toEqual({ one: "Luz", joint: "&", two: "Leo" });
  expect(couple("Ana María e Ignacio")).toEqual({ one: "Ana María", joint: "e", two: "Ignacio" });
  expect(couple("Los Restrepo")).toEqual({ one: "Los Restrepo", joint: "", two: "" });
});
