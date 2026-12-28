import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFacts, sceneOrder, type HiloAzulData } from "./facts";
import { hiloAbundantFixture, hiloFixture, hiloReducedFixture } from "./fixtures";
import Invitation from "./Invitation";

const html = (data: HiloAzulData) => renderToStaticMarkup(<Invitation data={data} />);
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const withDetails = (details: HiloAzulData["content"]["details"]) => ({ ...hiloFixture, content: { ...hiloFixture.content, details } });

describe("Hilo azul readable page", () => {
  it("states every confirmed fact without JavaScript", () => {
    const page = text(html(hiloFixture));
    for (const fact of ["Renata", "Sábado 20 de noviembre de 2027", "Invitan: Lucía y Andrés Rivera", "Capilla del Prado", "Casa Alhelí", "Vestuario formal", "Blanco", "Dorado", "Lluvia de sobres", "Respóndeme antes del 1 de noviembre"]) expect(page).toContain(fact);
    expect(html(hiloFixture)).toContain("https://wa.me/573000000000");
  });
  it("leaves out whatever the order did not answer", () => {
    expect(sceneOrder(readFacts(hiloReducedFixture))).toEqual(["cover", "countdown", "date", "map", "rsvp"]);
    const page = html({ ...hiloReducedFixture, capabilities: {} });
    expect(page).not.toMatch(/data-scene="(countdown|gifts|dress|colors|ceremony|transport|note)"|wa\.me|<input|Cómo llegar/);
    expect(text(page)).toContain("Te espero");
  });
  it("orders the hours of the same day and dates a ceremony held on another", () => {
    expect(readFacts(hiloAbundantFixture).moments.map((moment) => moment.label)).toEqual(["Sale el bus", "Ceremonia", "Recepción"]);
    const [ceremony, reception] = hiloFixture.content.moments;
    const page = text(html({ ...hiloFixture, publicFacts: { event: { ...hiloFixture.publicFacts.event, startsAt: "2027-11-19T16:30:00-05:00" } }, content: { ...hiloFixture.content, moments: [{ ...ceremony, date: "2027-11-19" }, reception] } }));
    expect(page).toContain("Viernes 19 de noviembre de 2027");
    expect(page).toContain("Sábado 20 de noviembre, 7:00 p. m.");
  });
  it("gives a spool to each color it knows and writes the others as they came", () => {
    const colors = (other: string) => readFacts(withDetails({ reservedColors: { tokens: ["white"], other } })).colors!;
    expect(colors("lila y verde").spools.map((spool) => spool.name)).toEqual(["blanco", "lila", "verde"]);
    expect(colors("tonos pastel")).toMatchObject({ spools: [{ name: "blanco" }], written: "Tonos pastel" });
  });
  it("shows the photos and names the song only when the order has them", () => {
    expect(html(hiloAbundantFixture).match(/aria-label="Ampliar: /g)).toHaveLength(4);
    expect(html(hiloAbundantFixture)).toContain("Escuchar la canción: Vals de papel, de Novi");
    expect(html(hiloFixture)).not.toMatch(/Ampliar|<audio|data-scene="gallery"/);
  });
  it("names each kind of gift, and nothing when she prefers not to mention them", () => {
    const gifts = (mode: NonNullable<HiloAzulData["content"]["details"]["gifts"]>["mode"]) => text(html(withDetails({ gifts: { mode } })));
    expect(gifts("cash_envelopes")).toContain("Lluvia de sobres");
    expect(gifts("transfer")).toContain("Por transferencia.");
    expect(gifts("external_registry")).toContain("Mesa de regalos");
    expect(gifts("none")).not.toMatch(/regalo/i);
  });
  it("fills in the name of a personalized guest", () => {
    expect(text(html(hiloAbundantFixture))).toContain("Para Tía Mónica");
    expect(html(hiloAbundantFixture)).toContain("Hola%2C%20soy%20T%C3%ADa%20M%C3%B3nica.");
  });
});
