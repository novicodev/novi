import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { WEDDING_SCENES } from "@/invitations/kit/scenes/wedding";
import type { Metadata } from "next";
import Azahar, { metadata as azahar } from "./azahar/demo/page";
import Olivo, { metadata as olivo } from "./olivo/demo/page";

const demos: Array<[string, string, () => React.ReactNode, Metadata, readonly string[]]> = [
  ["olivo", "Olivo", Olivo, olivo, []],
  ["azahar", "Azahar", Azahar, azahar, ["Once mudanzas y la misma maleta", "Luna, que llegó antes que los muebles", "Palomino, nuestro primer viaje"]],
];

describe.each(demos)("public demo of %s", (slug, name, Demo, metadata, own) => {
  const html = renderToStaticMarkup(<Demo />), text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("shows every section, with its two maps, gifts and reply", () => {
    for (const id of WEDDING_SCENES) expect(html).toContain(`data-scene="${id}"`);
    for (const fact of ["Elena y Tomás", "Sábado 13 de noviembre de 2027", "Capilla del Prado", "Casa Alhelí", "Lluvia de sobres", "23 de octubre", name, ...own]) expect(text).toContain(fact);
    expect(html.match(/href="https:\/\/maps\.google\.com/g)).toHaveLength(2);
  });
  it("is presented as a demo, writes to no real number and leads to its own order", () => {
    expect(text).toContain("Datos ficticios");
    expect(new Set(html.match(/wa\.me\/\d+/g))).toEqual(new Set(["wa.me/573000000000"]));
    expect(html).toContain(`href="/request?design=${slug}"`);
  });
  it("shows invented photos and a song that waits for a touch", () => {
    const media = [...html.matchAll(/<(?:img|audio)[^>]* src="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(media).size).toBe(5);
    for (const src of media) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    expect(html).not.toMatch(/autoplay/i);
  });
  it("has its own address, open to search engines", () => {
    expect(metadata.alternates?.canonical).toBe(`https://invitanovi.com/invitaciones/${slug}/demo`);
    expect(metadata.robots).toBeUndefined();
  });
});
