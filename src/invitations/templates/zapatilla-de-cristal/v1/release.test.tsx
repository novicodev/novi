import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readFacts, SCENES, sceneOrder, type XvData } from "@/invitations/kit/scenes/facts";
import { samples } from "@/invitations/kit/scenes/samples";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileZapatillaDeCristal } from "./compile";
import { order } from "./copy";
import { zapatillaDeCristalFixtureInput } from "./fixtures";
import Invitation from "./Invitation";

const html = (data: XvData) => renderToStaticMarkup(<Invitation data={data} />);
const text = (data: XvData) => html(data).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const withDetails = (details: XvData["content"]["details"]) => ({ ...samples.normal, content: { ...samples.normal.content, details } });

describe("Zapatilla de cristal release", () => {
  it("compiles the shared XV answers, transport included", () => {
    const compiled = compileZapatillaDeCristal(zapatillaDeCristalFixtureInput());
    if (!compiled.ok) throw new Error(JSON.stringify(compiled.errors));
    expect(compiled.data.release).toEqual({ implementationKey: "zapatilla-de-cristal", version: 1 });
    expect(compiled.data.content.transport?.meetingPoint.name).toBe("Plaza de las Acacias");
  });
  it("rejects an order with the animated envelope, which it does not show", () => {
    expect(compileZapatillaDeCristal({ ...zapatillaDeCristalFixtureInput(), commercialAccess: resolveCommercialAccess({ projectGrants: [{ entitlement: "envelopeMotion", source: "addon" }] }) }).ok).toBe(false);
  });
  it("ships every file its styles ask for", () => {
    const css = readFileSync(join(__dirname, "Invitation.module.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, path] of css.matchAll(/url\("(\/[^"]+)"\)/g)) expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
  });
});

describe("Zapatilla de cristal readable page", () => {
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
  it("says when the bus leaves, also at one", () => {
    const leaves = (time: string) => text({ ...samples.completo, content: { ...samples.completo.content, transport: { ...samples.completo.content.transport!, departureAt: `2027-11-20T${time}:00-05:00` } } });
    expect(leaves("15:30")).toMatch(/Sale a las 3:30/);
    expect(leaves("13:00")).toMatch(/Sale a la 1:00/);
  });
  it("keeps its own phrases away from a double meaning", () => {
    expect(text(samples.completo)).not.toMatch(/\b(toc[aoóe]\w*|se abre|abrirse|te vienes|¿vienes)/i);
  });
  it("greets the guest of a personal link, and nobody in the general one", () => {
    const capabilities = { noviRsvp: { payload: { version: 1, source: "invitation-token", greeting: true } } };
    expect(text({ ...samples.normal, capabilities, guest: { name: "Pérez", treatment: "fam" } })).toContain("Querida familia Pérez");
    expect(html({ ...samples.normal, capabilities })).not.toContain('data-t="guest"');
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
});
