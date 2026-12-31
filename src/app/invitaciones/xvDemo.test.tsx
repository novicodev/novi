import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import DaliaCoral, { metadata as daliaCoral } from "./dalia-coral/demo/page";
import HiloAzul, { metadata as hiloAzul } from "./hilo-azul/demo/page";
import JardinDePapel, { metadata as jardinDePapel } from "./jardin-de-papel/demo/page";
import ZapatillaDeCristal, { metadata as zapatillaDeCristal } from "./zapatilla-de-cristal/demo/page";
import Vitral, { metadata as vitral } from "./vitral/demo/page";

const demos: Array<[string, string, () => React.ReactNode, Metadata]> = [
  ["hilo-azul", "Hilo azul", HiloAzul, hiloAzul],
  ["vitral", "Vitral", Vitral, vitral],
  ["jardin-de-papel", "Jardín de papel", JardinDePapel, jardinDePapel],
  ["dalia-coral", "Dalia coral", DaliaCoral, daliaCoral],
  ["zapatilla-de-cristal", "Zapatilla de cristal", ZapatillaDeCristal, zapatillaDeCristal],
];

describe.each(demos)("public demo of %s", (slug, name, Demo, metadata) => {
  const html = renderToStaticMarkup(<Demo />), text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("shows every section, with its map, countdown, gifts and reply", () => {
    for (const id of ["cover", "message", "countdown", "date", "ceremony", "transport", "gallery", "dress", "colors", "gifts", "note", "rsvp"]) expect(html).toContain(`data-scene="${id}"`);
    for (const fact of ["Renata", "Sábado 20 de noviembre de 2027", "Capilla del Prado", "Casa Alhelí", "Parque de las Acacias", "Rosa", "Lila", "Lluvia de sobres", "1 de noviembre", "#LosXVdeRenata"]) expect(text).toContain(fact);
    // Ceremony, party and meeting point of the bus.
    expect(html.match(/href="https:\/\/maps\.google\.com/g)).toHaveLength(3);
  });
  it("is presented as a demo, writes to no real number and leads to its own order", () => {
    expect(text).toContain("Datos ficticios");
    expect(text).toContain(`Diseño ${name}`);
    expect(new Set(html.match(/wa\.me\/\d+/g))).toEqual(new Set(["wa.me/573000000000"]));
    expect(html).toContain(`href="/request?design=${slug}"`);
    expect(text).toContain("Quiero esta");
  });
  it("shows invented photos and an original song, which waits for a touch", () => {
    const media = [...html.matchAll(/<(?:img|audio)[^>]* src="([^"]+)"/g)].map((match) => match[1]);
    expect(media.filter((src) => src.startsWith("/invitation-releases/xv-muestras/v1/"))).toHaveLength(5);
    for (const src of media) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    expect(html).toContain("Escuchar la canción: Vals de papel, de Novi");
    expect(html).not.toMatch(/autoplay/i);
  });
  it("has its own address, open to search engines, and a photograph that exists", () => {
    expect(metadata.alternates?.canonical).toBe(`https://invitanovi.com/invitaciones/${slug}/demo`);
    expect(metadata.robots).toBeUndefined();
    expect(existsSync(join(__dirname, slug, "demo/page.tsx"))).toBe(true);
    const [, photo] = html.match(/<img[^>]* src="([^"]+)"/)!;
    expect(existsSync(join(process.cwd(), "public", photo))).toBe(true);
  });
});
