import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { BriefScreen } from "./BriefScreen";

const noop = () => {};

describe("BriefScreen — V2 fields (PR2 task 2.1)", () => {
  it("renders all V2 brief fields with accessible labels", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} onCommit={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("Título");
    expect(html).toContain("Resumen");
    expect(html).toContain("Preferencias visuales");
    expect(html).toContain("Paleta");
    expect(html).toContain("Tipografía");
    expect(html).toContain("Referencias");
    expect(html).toContain("Elementos deseados");
    expect(html).toContain("Elementos a evitar");
    expect(html).toContain("Estilo libre");
    expect(html).toContain('data-testid="brief-screen"');
  });

  it("rehydrates from briefAnswers for back-nav", () => {
    const html = renderToStaticMarkup(
      <BriefScreen
        initialAnswers={{ title: "Mi boda", summary: "Resumen previo", visualPreferences: ["minimalista"] } as unknown as Record<string, unknown>}
        onCommit={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    expect(html).toContain("Mi boda");
    expect(html).toContain("Resumen previo");
  });

  it("exposes typed navigation: Continuar y Volver", () => {
    const html = renderToStaticMarkup(
      <BriefScreen initialAnswers={{}} onCommit={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("Continuar");
    expect(html).toContain("Volver");
  });
});
