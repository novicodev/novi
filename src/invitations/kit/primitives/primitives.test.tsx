import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EventDateTime } from "./EventDateTime";
import { Footer } from "./Footer";
import { Gallery } from "./Gallery";
import { HeroMedia } from "./HeroMedia";
import { Rsvp } from "./Rsvp";
import { TextBlock } from "./TextBlock";
import { Venue } from "./Venue";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));

describe("shared runtime primitives", () => {
  it("renders a media fallback without an image when media is absent", () => {
    expect(renderToStaticMarkup(<HeroMedia fallback="Imagen no disponible" />)).toContain("Imagen no disponible");
    expect(renderToStaticMarkup(<HeroMedia />)).toBe("");
  });

  it("preserves authored text and omits an empty block", () => {
    const html = renderToStaticMarkup(<TextBlock heading="Bienvenidos" paragraphs={["Una noche especial"]} signature="Con cariño" />);
    expect(html).toContain("<h2");
    expect(html).toContain("Una noche especial");
    expect(renderToStaticMarkup(<TextBlock paragraphs={[]} />)).toBe("");
  });

  it("omits the entire section for paragraphs: [] plus a signature", () => {
    expect(renderToStaticMarkup(<TextBlock paragraphs={[]} signature="Ana" className="padding divider" />)).toBe("");
    expect(renderToStaticMarkup(<TextBlock heading=" " paragraphs={[" "]} signature="Ana" />)).toBe("");
  });

  it("exposes date/time and venue through semantic HTML", () => {
    const date = renderToStaticMarkup(<EventDateTime startsAt="2026-10-10T23:00:00Z" timeZone="America/Bogota" />);
    expect(date).toContain("<dl");
    expect(date).toContain("<time dateTime=\"2026-10-10T23:00:00Z\">");
    const venue = renderToStaticMarkup(<Venue name="Casa" address="Calle 1" />);
    expect(venue).toContain("<address>Calle 1</address>");
    expect(venue).not.toContain("<iframe");
  });

  it("renders a usable RSVP action and a readable missing-contact state", () => {
    const link = renderToStaticMarkup(<Rsvp phone="573001112233" message="Confirmo" />);
    expect(link).toContain("https://wa.me/573001112233");
    expect(renderToStaticMarkup(<Rsvp phone={null} message="Confirmo" />)).toContain("La confirmación no está disponible.");
  });

  it("does not create empty gallery or footer regions", () => {
    expect(renderToStaticMarkup(<Gallery images={[]} />)).toBe("");
    expect(renderToStaticMarkup(<Footer />)).toBe("");
  });
});
