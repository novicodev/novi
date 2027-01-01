import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readWeddingFacts, type WeddingData } from "@/invitations/kit/scenes/wedding";
import { weddingSamples as samples } from "@/invitations/kit/scenes/weddingSamples";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileAzahar } from "./compile";
import { carvedHour, sceneCopy, sectionsOf } from "./copy";
import { azaharFixtureInput } from "./fixtures";
import { PIECES } from "./wall/pieces";
import { vitralFixtureInput } from "@/invitations/templates/vitral/v1/fixtures";
import Invitation from "./Invitation";

const html = (data: WeddingData) => renderToStaticMarkup(<Invitation data={data} />);
/** What is read when nothing is staged. */
const read = (markup: string) => markup.replace(/<(p|button) [^>]*data-(ending|staged-only)[^>]*>[^<]*<\/\1>/g, "").replace(/<span data-initial="">(.*?)<\/span>/g, "$1").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/[\s\u00a0]+/g, " ");
const text = (data: WeddingData) => read(html(data));
const withContent = (content: Partial<WeddingData["content"]>) => ({ ...samples.normal, content: { ...samples.normal.content, ...content } });
const order = (data: WeddingData) => sectionsOf(readWeddingFacts(data));
const compile = (reduced = false, answers: Record<string, unknown> = {}) => {
  const input = azaharFixtureInput(reduced), compiled = compileAzahar({ ...input, correctedAnswers: { ...input.correctedAnswers, ...answers } } as typeof input);
  if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
  return { ...compiled.data, assets: [], guest: null } as unknown as WeddingData;
};

describe("Azahar release", () => {
  it("shows every answer of the wedding form, with its maps, its list and its confirmation", () => {
    const page = html(compile());
    for (const fact of ["Elena y Tomás", "13 de noviembre de 2027", "celebrarlo con la gente", "Marta y Juan, Rosa y Pedro", "parada de bus", "Palomino, donde nos conocimos", "Luna, que llegó antes que los muebles", "Café", "Ceremonia civil", "4:30", "Jardín Las Acacias", "Calle de muestra 9", "Recepción", "6:30", "Casa Alhelí", "Carrera de muestra 18", "Formal", "Vestido largo y corbata", "Blanco", "Dorado", "Oliva", "sin niños", "Gracias por pensar en nosotros", "Hay parqueadero", "23 de octubre"]) expect(read(page)).toContain(fact);
    expect(page.match(/Cómo llegar/g)).toHaveLength(2);
    for (const link of ["https://maps.app.goo.gl/MuestraRecepcion", "https://maps.google.com/?q=Medellin", "https://tienda.example/lista/elena-y-tomas", "https://wa.me/573000000000"]) expect(page).toContain(`href="${link}`);
  });
  it("leaves out the list when the couple changed their mind about the gifts", () => {
    expect(html(compile(false, { gifts: "cash_envelopes" }))).not.toMatch(/tienda\.example|Ver la lista/);
    expect(text(compile(false, { gifts: "none" }))).not.toMatch(/regalo|sobre\b/i);
  });
  it("does not take an XV order nor the animated envelope, which it does not show", () => {
    const input = azaharFixtureInput();
    expect(compileAzahar({ ...vitralFixtureInput(), settings: input.settings }).ok).toBe(false);
    expect(compileAzahar({ ...input, commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
  });
  it("ships every file its styles and its scenes ask for", () => {
    const from = (file: string) => readFileSync(join(__dirname, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), has = (path: string) => expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
    for (const [, path] of from("Invitation.module.css").matchAll(/url\("(\/[^"]+)"\)/g)) has(path);
    for (const name of ["plaster", "branches", "piece-clothes", "piece-envelope", "piece-gift", "piece-glasses", "piece-kite", "piece-bulb"]) has(`/invitation-releases/azahar/v1/${name}.webp`);
  });
  it("has every step of the two flowers, from closed to open", () => {
    for (const branch of ["a", "b"]) for (let i = 0; i < 6; i++) expect(PIECES).toHaveProperty(`f${branch}${i}`);
  });
});

describe("Azahar readable page", () => {
  it("leaves out whatever the couple did not answer", () => {
    expect(order(samples.completo)).toEqual(["cover", "message", "story", "figures", "gallery", "date", "ceremony", "reception", "dress", "gifts", "note", "rsvp"]);
    expect(order(samples.minimo)).toEqual(["cover", "date", "reception", "rsvp"]);
    expect(text(samples.minimo)).not.toMatch(/undefined|null|Cómo llegar|antes del/);
    expect(html({ ...samples.minimo, capabilities: {} })).not.toMatch(/wa\.me|<input|¿Nos acompañas\?/);
  });
  it("tells their story with figures, in their order, and without them leaves that part out", () => {
    const only = withContent({ narrative: {}, hero: { ...samples.normal.content.hero, hosts: undefined }, wedding: { figures: [{ id: "music" }, { id: "dog", text: "Luna" }] } });
    expect(order(only).slice(0, 3)).toEqual(["cover", "figures", "date"]);
    expect(text(only)).toMatch(/Nuestra historia .*Luna/);
    expect(html(only)).toContain('<p data-spoken="">Música</p>');
    expect(order(withContent({ wedding: {} }))).not.toContain("figures");
    // With the story written, its title is not said twice.
    expect(text(samples.normal).match(/Nuestra historia/g)).toHaveLength(1);
  });
  it("carves only the digits of an hour, and says the day when it is another one", () => {
    const facts = readWeddingFacts(samples.normal);
    expect(carvedHour(facts, { date: facts.date, hour: "4:30\u00a0p.\u00a0m." })).toEqual({ digits: "4:30", half: "p.\u00a0m." });
    expect(carvedHour(facts, { date: "2027-11-12", hour: "10:00\u00a0a.\u00a0m." })).toEqual({ digits: "10:00", half: "a.\u00a0m. del 12 de noviembre" });
    expect(sceneCopy(readWeddingFacts(compile(false, { ceremonyTime: "16:30" }))).ceremony.hour).toMatch(/^4:30/);
  });
  it("keeps for reading aloud what is carved", () => {
    const page = html(samples.normal);
    expect(page).toMatch(/<h1 data-spoken="">Elena y Tomás<\/h1>/);
    expect(page).toMatch(/data-t="day" data-spoken="">13</);
    expect(page.match(/data-t="hour" data-spoken=""/g)).toHaveLength(2);
    // The initial of the story is one letter of the same text.
    expect(text(samples.normal)).toContain("Nos conocimos en una parada de bus");
    expect(page).toMatch(/data-t="thanks" data-ending="" aria-hidden="true"/);
  });
  it("shows the photos and names the song only when the order has them", () => {
    expect(html(samples.completo).match(/aria-label="Ampliar: /g)).toHaveLength(8);
    expect(html(samples.completo)).toContain("Escuchar la canción: Vals de papel, de Novi");
    expect(html(samples.normal)).not.toMatch(/Ampliar|<audio|data-scene="gallery"/);
  });
});
