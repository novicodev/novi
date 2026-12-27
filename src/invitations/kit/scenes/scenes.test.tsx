import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { mapLinks, readFacts, sceneOrder, type XvData } from "./facts";
import { samples } from "./samples";
import { WhatsAppReply } from "./WhatsAppReply";

const withDetails = (details: XvData["content"]["details"]) => readFacts({ ...samples.normal, content: { ...samples.normal.content, details } });
const copy = { ask: "Tu nombre", missing: "Falta tu nombre", coming: "Te espero", declined: "Gracias", yes: "Voy", no: "No voy" };

describe("facts of an XV invitation", () => {
  it("keeps only the sections that were answered, in the order of the design", () => {
    expect(sceneOrder(readFacts(samples.completo))).toHaveLength(12);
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
    expect(readFacts({ ...samples.completo, capabilities: { noviRsvp: {} } })).toMatchObject({ rsvp: "novi", whatsapp: null, guest: "" });
  });
});

it("answers by WhatsApp before any script runs", () => {
  const markup = renderToStaticMarkup(<WhatsAppReply phone="573000000000" message="Confirmo." eventName="Los XV de Renata" guest="Tía Mónica" copy={copy} />);
  const links = [...markup.matchAll(/href="([^"]+)"/g)].map(([, href]) => decodeURIComponent(href));
  expect(links[0]).toContain("https://wa.me/573000000000?text=Hola, soy Tía Mónica. Confirmo.");
  expect(links[1]).toContain("No podré asistir a Los XV de Renata.");
});
