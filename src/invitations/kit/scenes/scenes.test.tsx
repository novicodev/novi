import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { rowsOf } from "../gallery/placed";
import { mapLinks, readFacts, sceneOrder, type XvData } from "./facts";
import { samples } from "./samples";
import { WhatsAppReply } from "./WhatsAppReply";

const withDetails = (details: XvData["content"]["details"]) => readFacts({ ...samples.normal, content: { ...samples.normal.content, details } });
const copy = { ask: "Tu nombre", missing: "Falta tu nombre", coming: "Te espero", declined: "Gracias", yes: "Voy", no: "No voy" };

describe("facts of an XV invitation", () => {
  it("keeps only the sections that were answered, in the order of the design", () => {
    expect(sceneOrder(readFacts(samples.completo))).toHaveLength(13);
    expect(sceneOrder(readFacts(samples.minimo))).toEqual(["cover", "countdown", "date", "reception", "rsvp"]);
    expect(sceneOrder(readFacts(samples.minimo), ["cover", "gifts", "rsvp", "date"])).toEqual(["cover", "rsvp", "date"]);
  });
  it("orders the hours of the day and leaves out those of another", () => {
    expect(readFacts(samples.completo).moments.map(({ label }) => label)).toEqual(["Sale el bus", "Ceremonia", "Recepción"]);
    const [ceremony, reception] = samples.normal.content.moments;
    const facts = readFacts({ ...samples.normal, content: { ...samples.normal.content, moments: [{ ...ceremony, date: "2027-11-19" }, reception] } });
    expect(facts.moments).toEqual([{ label: "Recepción", time: "19:00", hour: "7:00\u00a0p.\u00a0m." }]);
  });
  it("draws the colors it knows and keeps any other wording as written", () => {
    expect(withDetails({ reservedColors: { tokens: ["white"], other: "lila y verde" } }).colors!.known.map(({ name }) => name)).toEqual(["blanco", "lila", "verde"]);
    expect(withDetails({ reservedColors: { tokens: ["white"], other: "tonos pastel" } }).colors).toMatchObject({ known: [{ name: "blanco" }], written: "Tonos pastel" });
    expect(withDetails({ reservedColors: { tokens: ["gold"] } }).colors).toMatchObject({ known: [{ name: "dorado" }], written: "" });
  });
  it("says nothing about gifts when she prefers not to mention them", () => {
    expect(withDetails({ gifts: { mode: "none" } }).gifts).toBeNull();
    expect(withDetails({ gifts: { mode: "transfer" } }).gifts).toEqual({ mode: "transfer", details: "" });
  });
  it("offers a map only with a confirmed link, and one way to answer", () => {
    expect(mapLinks(readFacts(samples.minimo)).reception).toBe("");
    expect(readFacts({ ...samples.normal, capabilities: {} })).toMatchObject({ rsvp: null, countdown: false, deadline: "" });
    expect(readFacts({ ...samples.completo, capabilities: { noviRsvp: {} } })).toMatchObject({ rsvp: "novi", whatsapp: null, guest: "", greeting: "", noviScene: false });
  });
  it("names the guest of a personal link, and nobody in the general one", () => {
    const capabilities = { noviRsvp: { payload: { version: 1, source: "invitation-token", greeting: true } } };
    expect(readFacts({ ...samples.normal, capabilities, guest: { name: "Laura y Andrés", treatment: "grupo" } })).toMatchObject({ guest: "Laura y Andrés", greeting: "Queridos Laura y Andrés", noviScene: true });
    expect(readFacts({ ...samples.normal, capabilities })).toMatchObject({ guest: "", greeting: "", noviScene: true });
    expect(readFacts(samples.completo)).toMatchObject({ greeting: "Para Tía Mónica", noviScene: false });
  });
});

describe("photos and song", () => {
  it("come only from the order, in its order", () => {
    const { gallery, music } = readFacts(samples.completo);
    expect(gallery.map(({ src }) => src.match(/(\w+)\.webp/)![1])).toEqual(["retrato", "lago", "vestido", "faroles"]);
    expect(music).toMatchObject({ title: "Vals de papel", artist: "Novi" });
    expect(readFacts(samples.normal)).toMatchObject({ gallery: [], music: null });
  });
  it("need the file of the song and its name, not only one of them", () => {
    expect(readFacts({ ...samples.completo, assets: [] }).music).toBeNull();
    expect(readFacts({ ...samples.completo, capabilities: {} }).music).toBeNull();
  });
  it("place every photo, never more than three across a phone", () => {
    for (let photos = 1; photos <= 8; photos++) for (const tall of [true, false]) {
      const rows = rowsOf(photos, tall);
      expect(rows.reduce((sum, count) => sum + count, 0)).toBe(photos);
      expect(Math.max(...rows)).toBeLessThanOrEqual(tall ? 3 : 4);
    }
  });
});

it("answers by WhatsApp before any script runs", () => {
  const markup = renderToStaticMarkup(<WhatsAppReply phone="573000000000" message="Confirmo." eventName="Los XV de Renata" guest="Tía Mónica" copy={copy} />);
  const links = [...markup.matchAll(/href="([^"]+)"/g)].map(([, href]) => decodeURIComponent(href));
  expect(links[0]).toContain("https://wa.me/573000000000?text=Hola, soy Tía Mónica. Confirmo.");
  expect(links[1]).toContain("No podré asistir a Los XV de Renata.");
  expect(markup).toContain("Ya tenemos tu nombre");
});
