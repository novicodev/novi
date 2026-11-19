import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Invitation from "./Invitation";
import { cinematicFixture } from "./fixtures";

// The enhancement may fail: the server-rendered invitation must still be complete.
describe("Cinematic U2 static presentation", () => {
  it("includes the whole journey, date and sample disclosures before hydration", () => {
    const html = renderToStaticMarkup(<Invitation data={cinematicFixture} />);
    for (const id of ["opening", "presentation", "date", "celebration", "details", "gallery", "rsvp"]) {
      expect(html).toContain(`id="${id}"`);
    }
    for (const content of [cinematicFixture.name, cinematicFixture.startsAt, "Capilla del Jardín", "Casa de las Flores", "Vestimenta", "Regalos", "Demostración", "no se envía ni se guarda"]) {
      expect(html).toContain(content);
    }
    expect(html).not.toMatch(/data-motion="true"|<form|type="submit"|wa\.me|maps\.google|invitacion=/);
    expect(html).not.toMatch(/Asistencia confirmada|Respuesta guardada/);
  });

  it("keeps original image links and readable content with fewer sample photos", () => {
    const data = { ...cinematicFixture, name: "María Alejandra de los Ángeles", gallery: cinematicFixture.gallery.slice(0, 2) };
    const html = renderToStaticMarkup(<Invitation data={data} />);
    expect(html).toContain(data.name);
    expect(html).toContain(`href="${data.gallery[0].src}"`);
    expect(html).not.toContain("botanical.webp");
  });
});
