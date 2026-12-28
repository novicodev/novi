import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { portfolioFamilies } from "@/lib/portfolio/catalog";
import { designPicture, eventLine, invitationMetadata, invitationPictures, metadataBase } from "./shareMetadata";

const file = (url: string) => join(process.cwd(), "public", url);
/** WhatsApp shows a picture large only when it is a light file. */
function expectShareable(url: string) {
  expect(existsSync(file(url)), url).toBe(true);
  expect(statSync(file(url)).size, url).toBeLessThan(300_000);
  const head = Buffer.alloc(3), descriptor = openSync(file(url), "r");
  readSync(descriptor, head, 0, 3, 0); closeSync(descriptor);
  expect(head.toString("hex"), url).toBe("ffd8ff");
}
const event = { startsAt: "2027-11-20T16:30:00-05:00", timeZone: "America/Bogota", venue: { name: "Casa Alhelí" } };
const imageOf = (template?: string) => (invitationMetadata({ slug: "renata", title: "Los XV de Renata", description: eventLine(event), template }).openGraph?.images as Array<{ url: string }>)[0].url;

describe("what is seen when a link is shared", () => {
  it("has a light picture for every design of the catalog", () => {
    for (const family of portfolioFamilies) expectShareable(designPicture(family).url);
  });
  it("gives each sold invitation the picture of its template, or the general one", () => {
    for (const template of Object.keys(invitationPictures)) {
      expect(imageOf(template)).toBe(`/brand/compartir/invitaciones/${template}.jpg`);
      expectShareable(imageOf(template));
    }
    for (const template of [undefined, "shared-runtime", "xv-romantico", "constructor"]) expect(imageOf(template)).toBe("/brand/compartir/invitaciones/novi.jpg");
    expectShareable(imageOf());
  });
  it("tells whose celebration it is, when and where, at the public address", () => {
    const metadata = invitationMetadata({ slug: "renata", title: "Los XV de Renata", description: eventLine(event), template: "vitral" });
    expect(metadata).toMatchObject({ title: "Los XV de Renata — Novi", description: "Sábado 20 de noviembre de 2027 · Casa Alhelí",
      openGraph: { title: "Los XV de Renata", description: "Sábado 20 de noviembre de 2027 · Casa Alhelí", url: "/renata", locale: "es_CO", siteName: "Novi" } });
    expect(metadataBase.href).toBe("https://invitanovi.com/");
  });
  it("uses the day of the event in its own time zone and survives a date it cannot read", () => {
    expect(eventLine({ ...event, startsAt: "2027-11-21T02:00:00Z" })).toBe("Sábado 20 de noviembre de 2027 · Casa Alhelí");
    expect(eventLine({ ...event, startsAt: "" })).toBe("Casa Alhelí");
    expect(eventLine({ startsAt: event.startsAt, venue: { name: " " } })).toBe("Sábado 20 de noviembre de 2027");
  });
});
