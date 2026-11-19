import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Invitation from "./Invitation";
import { studyDateLabels } from "./studyDateLabels";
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

const cover = { ...cinematicFixture.cover, src: "/independent-cover.webp" };
describe("Independent cover and consistent event dates", () => {
  it.each([0, 1, 3])("keeps the cover with %i gallery photos", (count) => {
    const html = renderToStaticMarkup(<Invitation data={{ ...cinematicFixture, cover, gallery: cinematicFixture.gallery.slice(0, count) }} />);
    const opening = html.split('id="opening"')[1].split("</section>")[0];
    expect(opening).toContain(cover.src);
    expect(opening).toContain(cinematicFixture.name);
  });

  it("does not use gallery ordering to select the cover", () => {
    const html = renderToStaticMarkup(<Invitation data={{ ...cinematicFixture, cover, gallery: [cinematicFixture.gallery[2], cinematicFixture.gallery[0], cinematicFixture.gallery[1]] }} />);
    const opening = html.split('id="opening"')[1].split("</section>")[0];
    expect(opening).toContain(cover.src);
    expect(opening).not.toContain("botanical.webp");
  });

  it.each([null, undefined])("has a complete visual fallback without a cover (%s)", (missing) => {
    const html = renderToStaticMarkup(<Invitation data={{ ...cinematicFixture, cover: missing, gallery: [] }} />);
    const opening = html.split('id="opening"')[1].split("</section>")[0];
    expect(opening).not.toContain("<img");
    expect(opening).toContain(cinematicFixture.name);
    expect(html).toContain('id="rsvp"');
    expect(html).not.toContain('id="gallery"');
    expect(html).not.toContain('href="#gallery"');
  });

  it("derives all displayed dates from timestamps, including independent moment days", () => {
    const data = { ...cinematicFixture, startsAt: "2028-02-20T01:30:00Z", moments: cinematicFixture.moments.map((moment, index) => ({ ...moment, startsAt: index === 0 ? "2028-02-18T16:15:00-05:00" : "2028-02-19T20:30:00-05:00" })) };
    const html = renderToStaticMarkup(<Invitation data={data} />);
    // The main instant is February 19 in the fixture's Colombia time zone.
    expect(html).toContain("febrero");
    expect(html).toContain("19.02.2028");
    expect(html).toContain("2028-02-18T16:15:00-05:00");
    expect(html).toContain("18 de febrero de 2028");
    expect(html).toContain("16:15");
    expect(html).not.toContain("2027");
    expect(html).not.toContain("octubre");
  });
});


it("uses stable whitespace in time labels across server and browser ICU versions", () => {
  expect(studyDateLabels(cinematicFixture.startsAt, cinematicFixture.timeZone).time).toBe("7:00 p. m.");
});

it("does not borrow a gallery photo when the independent cover is missing", () => {
  const html = renderToStaticMarkup(<Invitation data={{ ...cinematicFixture, cover: null }} />);
  const opening = html.split('id="opening"')[1].split("</section>")[0];
  expect(opening).not.toContain("<img");
  expect(html).toContain('id="gallery"');
});
