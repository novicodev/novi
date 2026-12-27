import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readFacts, SCENES, sceneOrder, type XvData } from "@/invitations/kit/scenes/facts";
import { samples } from "@/invitations/kit/scenes/samples";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileDaliaCoral } from "./compile";
import { order } from "./copy";
import { daliaCoralFixtureInput } from "./fixtures";
import Invitation from "./Invitation";
import { daliaCoralManifest } from "./manifest";
import { SPARE, stopsOf, themeOf } from "./flower/stops";

const html = (data: XvData) => renderToStaticMarkup(<Invitation data={data} />);
const text = (data: XvData) => html(data).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const withDetails = (details: XvData["content"]["details"]) => ({ ...samples.normal, content: { ...samples.normal.content, details } });

describe("Dalia coral release", () => {
  it("compiles the shared XV answers, transport included", () => {
    const compiled = compileDaliaCoral(daliaCoralFixtureInput());
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.release).toEqual({ implementationKey: "dalia-coral", version: 1 });
    expect(compiled.data.content.transport?.meetingPoint.name).toBe("Plaza de las Acacias");
  });
  it("rejects an order with the animated envelope, which it does not show", () => {
    expect(compileDaliaCoral({ ...daliaCoralFixtureInput(), commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
  });
  it("ships every file its styles ask for", () => {
    const css = readFileSync(join(__dirname, "Invitation.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, path] of css.matchAll(/url\("(\/[^"]+)"\)/g)) expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
  });
});

describe("Dalia coral readable page", () => {
  it("states every confirmed answer without JavaScript", () => {
    const page = text(samples.completo);
    for (const fact of ["María Alejandra de los Ángeles", "20 de noviembre de 2027", "Lucía y Andrés Rivera", "Capilla del Prado", "Casa Alhelí", "Parque de las Acacias", "Zapatos cómodos", "Blanco", "Verde", "libros", "parqueadero", "1 de noviembre", "Tía Mónica"]) expect(page).toContain(fact);
    expect(html(samples.normal).match(/https:\/\/maps\.google\.com/g)).toHaveLength(2);
    expect(html(samples.normal)).toContain("https://wa.me/573000000000");
  });
  it("leaves out whatever the order did not answer", () => {
    expect([...order].sort()).toEqual([...SCENES].sort());
    expect(sceneOrder(readFacts(samples.minimo), order).sort()).toEqual(["countdown", "cover", "date", "reception", "rsvp"]);
    expect(html({ ...samples.minimo, capabilities: {} })).not.toMatch(/wa\.me|<input|Cómo llegar|undefined|null/);
  });
  it("shows the photos and names the song only when the order has them", () => {
    expect(html(samples.completo).match(/aria-label="Ampliar: /g)).toHaveLength(4);
    expect(html(samples.completo)).toContain("Escuchar la canción: Vals de papel, de Novi");
    expect(html(samples.normal)).not.toMatch(/Ampliar|<audio|data-scene="gallery"/);
  });
  it("does not mention gifts when she prefers not to, nor calls a free dress code pending", () => {
    expect(text(withDetails({ gifts: { mode: "none" } }))).not.toMatch(/regalo/i);
    expect(text(withDetails({ dressCode: { code: "unspecified" } }))).not.toMatch(/por confirmar/i);
  });
  it("keeps for reading aloud what the scenes draw", () => {
    const page = html(samples.completo);
    expect(page).toMatch(/data-t="moments" data-spoken="">Sale el bus: 3:30/);
    expect(page).toMatch(/data-t="names" data-spoken="">Blanco, Dorado, Rosa, Rojo, Lila, Verde</);
    expect(page).not.toMatch(/data-t="(title|address|text)" data-spoken="">(Casa|Carrera|Zapatos)/);
  });
  it("says the day of what happens on another date, and one o'clock in singular", () => {
    const bus = { meetingPoint: { name: "Parque", mapsUrl: "https://maps.google.com/?q=Parque" }, departureAt: "2027-11-19T13:00:00-05:00" };
    expect(text({ ...samples.normal, content: { ...samples.normal.content, transport: bus } })).toMatch(/Sale el 19 de noviembre a la 1:00/);
  });
});

describe("Dalia coral journey", () => {
  it("never gives two neighbors the same color, whatever the order leaves out", () => {
    const { content } = samples.completo, details = content.details!, optional = ["dressCode", "reservedColors", "gifts", "note", "importantNote"].filter((key) => key in details);
    for (let mask = 0; mask < 1 << optional.length; mask++) for (const transport of [content.transport, undefined]) for (const assets of [samples.completo.assets, []]) for (const portrait of [true, false]) {
      const kept = Object.fromEntries(Object.entries(details).filter(([key]) => !optional.includes(key) || mask & (1 << optional.indexOf(key))));
      const themes = stopsOf(readFacts({ ...samples.completo, assets, content: { ...content, transport, details: kept } }), portrait).map((id) => themeOf(id).back);
      themes.slice(1).forEach((theme, i) => expect(theme).not.toBe(themes[i]));
    }
  });
  it("lays each section under the one before as far as the flower needs", () => {
    const css = readFileSync(join(__dirname, "Invitation.module.css"), "utf8");
    expect(Number(css.match(/--overlap: ([\d.]+)/)?.[1])).toBeCloseTo(1 + SPARE);
  });
});

it("says nothing about the flower that could be read twice", () => {
  const pages = Object.values(samples).flatMap((data) => [data, { ...data, capabilities: {} }]).map((data) => text({ ...data, content: { ...data.content, narrative: {} } })).join(" ");
  expect(pages).not.toMatch(/\babr(e|ir|iré|irme|irse|ió|iendo)\b|abiert|capullo|botón|desflor|deshoj|pétalo|flor\b/i);
  expect(JSON.stringify(daliaCoralManifest)).not.toMatch(/\bse abre|capullo|desflor/i);
});
