import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { frameArtwork } from "./artwork";
import { cuentoAbundantFixture, cuentoFixture, provisionalArtwork } from "./fixtures";
import Invitation, { type CuentoDeHadasData } from "./Invitation";

const artwork = provisionalArtwork("/art.webp");
const html = (data: CuentoDeHadasData) => renderToStaticMarkup(<Invitation data={data} artwork={artwork} />);
const text = (markup: string) => markup.replace(/<[^>]+>/g, "");

describe("Cuento de hadas design", () => {
  it("renders the confirmed facts and keeps the message readable as whole text", () => {
    const markup = html(cuentoFixture);
    expect(text(markup)).toContain("Quiero compartir contigo la noche en que mi cuento comienza.");
    expect(text(markup)).toContain("Cuando el reloj marque las siete");
    expect(markup).toContain("Jardín de Cristal");
    expect(markup).toContain("Confirma antes del 1 de octubre.");
    expect(markup).toContain("https://wa.me/573000000000");
  });
  it("adds ceremony and transport only when they exist", () => {
    expect(html(cuentoFixture)).not.toMatch(/Antes, la ceremonia|data-beat="transport"/);
    const markup = html(cuentoAbundantFixture);
    expect(markup).toContain("Parroquia de la Colina");
    expect(markup).toContain('data-beat="transport"');
    expect(text(markup)).toContain("Cuando el reloj marque la hora");
  });
  it("omits empty details, RSVP and countdown without leaving their headings", () => {
    const markup = html({ ...cuentoFixture, capabilities: {}, content: { ...cuentoFixture.content, details: {}, narrative: {} } });
    expect(markup).not.toMatch(/data-beat="details"|Falta un personaje|Tiempo hasta la celebración/);
    expect(markup).toContain('id="cuento-ending"');
  });
  it("draws each confirmed detail and keeps its answer as text", () => {
    const markup = html(cuentoAbundantFixture);
    expect(text(markup)).toContain("Código de vestuarioFormalVestido largo y traje oscuro.");
    expect(text(markup)).toMatch(/Colores reservados.*Blanco.*Dorado.*Azul.*Tampoco lila/);
    expect(text(markup)).toContain("Lluvia de sobresTu presencia es el mejor regalo.");
    expect(markup.match(/data-detail="/g)).toHaveLength(4);
  });
  it("shows only the details that exist, whatever their answer", () => {
    const only = (details: CuentoDeHadasData["content"]["details"]) => html({ ...cuentoFixture, content: { ...cuentoFixture.content, details } });
    expect(only({ note: "Hay parqueadero." }).match(/data-detail="[^"]+"/g)).toEqual(['data-detail="note"']);
    expect(text(only({ gifts: { mode: "none" } }))).toContain("Sin regalos");
    expect(text(only({ dressCode: { code: "unspecified" } }))).toContain("Por confirmar");
  });
  it("shows the portrait only when the client authorized one", () => {
    expect(html(cuentoFixture)).not.toContain('data-beat="portrait"');
    const portrait = { role: "hero", src: "/portrait.webp", alt: "Retrato" } as CuentoDeHadasData["assets"][number];
    expect(html({ ...cuentoFixture, assets: [portrait] })).toContain('src="/portrait.webp"');
  });
  it("frames artwork windows inside the image bounds", () => {
    expect(frameArtwork(artwork, { x: 0, y: 1 }, 2, 1)).toMatchObject({ backgroundPosition: "0.00% 100.00%", backgroundSize: "200% auto" });
  });
});
