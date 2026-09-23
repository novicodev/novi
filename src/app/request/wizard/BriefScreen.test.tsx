import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BriefScreen } from "./BriefScreen";

const noop = () => {};

describe("BriefScreen — V2 fields (PR2 task 2.1)", () => {
  it("renders the first, focused stage with accessible labels", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} onCommit={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).not.toContain("Ponle un nombre a tu invitación");
    expect(html).toContain("Describe tu idea en pocas palabras");
    expect(html).toContain("Dirección visual");
    expect(html).toContain("1 de 2");
    expect(html).toContain("Limpio y sereno");
    expect(html).toContain("Suave y cercano");
    expect(html).toContain("Atemporal y formal");
    expect(html).toContain('data-testid="brief-screen"');
  });

  it("rehydrates from briefAnswers for back-nav", () => {
    const html = renderToStaticMarkup(
      <BriefScreen
        initialAnswers={{ summary: "Resumen previo", visualPreferences: ["minimalista"] } as unknown as Record<string, unknown>}
        onCommit={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    expect(html).toContain("Resumen previo");
  });

  it("exposes typed navigation: Continuar y Volver", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} onCommit={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("Continuar con los detalles");
    expect(html).toContain("Volver");
  });

  it("renders the simplified one-screen XV brief-v3", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} eventType="xv" onCommit={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("¿Qué mundo visual se acerca más a lo que imaginas?");
    expect(html).toContain("¿Cómo quieres que se sienta?");
    expect(html).toContain("¿Hay algún color que te gustaría incluir?");
    expect(html).toContain("Cielo de ensueño");
    expect(html).not.toContain("Estilo de letras");
    expect(html).not.toContain("1 de 2");
  });

  it("keeps sensations independent from the multi-select color modifiers", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} eventType="xv" onCommit={noop} onNext={noop} onBack={noop} />,
    );

    expect(html.match(/data-multiple=""/g) ?? []).toHaveLength(2);
    expect(html).toContain('data-testid="xv-sensations"');
  });

  it("does not render invalid persisted sensations as a selected option", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{ sensations: ["delicada", "unknown"] }} eventType="xv" onCommit={noop} onNext={noop} onBack={noop} />,
    );

    expect(html).toContain("Delicada");
    expect(html).not.toContain('value="unknown"');
  });
});
