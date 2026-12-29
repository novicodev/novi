import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { WEDDING_SCENES } from "@/invitations/kit/scenes/wedding";
import Demo, { metadata } from "./page";

describe("public demo of Olivo", () => {
  const html = renderToStaticMarkup(<Demo />), text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

  it("shows every section, with its two maps, gifts and reply", () => {
    for (const id of WEDDING_SCENES) expect(html).toContain(`data-scene="${id}"`);
    for (const fact of ["Elena y Tomás", "Sábado 13 de noviembre de 2027", "Capilla del Prado", "Casa Alhelí", "Lluvia de sobres", "23 de octubre"]) expect(text).toContain(fact);
    expect(html.match(/href="https:\/\/maps\.google\.com/g)).toHaveLength(2);
  });
  it("is presented as a demo, writes to no real number and leads to its own order", () => {
    expect(text).toContain("Datos ficticios");
    expect(new Set(html.match(/wa\.me\/\d+/g))).toEqual(new Set(["wa.me/573000000000"]));
    expect(html).toContain('href="/request?design=olivo"');
  });
  it("closes with the signature that a sold one has", () => {
    expect(html.match(/data-signature=""/g)).toHaveLength(1);
  });
  it("shows invented photos and a song that waits for a touch", () => {
    const media = [...html.matchAll(/<(?:img|audio)[^>]* src="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(media).size).toBe(5);
    for (const src of media) expect(existsSync(join(process.cwd(), "public", src)), src).toBe(true);
    expect(html).not.toMatch(/autoplay/i);
  });
  it("has its own address, open to search engines", () => {
    expect(metadata.alternates?.canonical).toBe("https://invitanovi.com/invitaciones/olivo/demo");
    expect(metadata.robots).toBeUndefined();
  });
});
