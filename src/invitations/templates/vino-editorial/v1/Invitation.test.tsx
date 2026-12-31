import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { getPortfolioFamily } from "@/lib/portfolio/catalog";
import { resolveCommercialAccess } from "@/lib/commercial/entitlements";
import { compileVinoEditorial } from "./compile";
import { abundant, demo, minimal, vinoEditorialFixtureInput } from "./fixtures";
import { vinoEditorialManifest } from "./manifest";
import Invitation, { type VinoEditorialData } from "./Invitation";

vi.mock("server-only", () => ({}));
const html = (data: VinoEditorialData) => renderToStaticMarkup(<Invitation data={data} />);

it("shows Alma’s facts without inventing a portrait or map", () => {
  const markup = html(demo);
  for (const fact of ["Alma", "Familia Rivera", "Jardines del Alba", "Medellín", "7:00", "2027", "Tiempo hasta la celebración"]) expect(markup).toContain(fact);
  expect(markup).not.toMatch(/<img|Cómo llegar|Ceremonia|Transporte/);
});

it("omits entire missing sections", () => {
  expect(html(minimal)).not.toMatch(/El comienzo|Regalos|vestuario|Colores reservados|acompañas|Tiempo hasta|<footer|<img/);
});

it("places the portrait after the date and renders the supplied details", () => {
  const markup = html(abundant);
  expect(markup).toMatch(/Tiempo hasta.*<img.*Ceremonia.*Recepción.*Transporte/);
  for (const fact of ["María Alejandra", "Formal", "blanco, dorado", "Lluvia de sobres", "parqueadero", "https://wa.me/"]) expect(markup).toContain(fact);
});

it("matches the catalog and refuses unsupported grants", () => {
  expect(getPortfolioFamily("vino-editorial")?.primaryVariant).toBe(vinoEditorialManifest.variant);
  const commercialAccess = resolveCommercialAccess({ projectGrants: [{ entitlement: "music", source: "addon" }] });
  expect(compileVinoEditorial({ ...vinoEditorialFixtureInput(), commercialAccess }).ok).toBe(false);
});

it("keeps the demonstration inert and renders Novi without the WhatsApp link", () => {
  const preview = renderToStaticMarkup(<Invitation data={demo} preview />);
  expect(preview).toContain("Confirmar por WhatsApp");
  expect(preview).not.toContain("wa.me");
  const noviRsvp = { payload: { version: 1, source: "invitation-token" }, fallback: "generic" } as const;
  const markup = html({ ...minimal, capabilities: { noviRsvp } });
  expect(markup).toContain("Activa JavaScript para confirmar");
  expect(markup).not.toContain("WhatsApp");
});

it("keeps the cover static and progressively reveals only present sections", () => {
  expect(html(minimal).match(/data-reveal/g)).toHaveLength(2);
  expect(html(abundant).match(/data-reveal/g)).toHaveLength(6);
  for (const protagonist of ["Sofía", "Isabella", "Valentina", "María José"]) {
    const cover = html({ ...minimal, content: { ...minimal.content, hero: { title: protagonist, protagonist } } });
    expect(cover).toContain(protagonist);
    expect(cover).not.toContain("data-long");
  }
});
