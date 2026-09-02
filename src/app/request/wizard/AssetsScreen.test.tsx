import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AssetsScreen } from "./AssetsScreen";

const noop = () => {};

describe("AssetsScreen — in-memory staging (PR2 task 2.2)", () => {
  it("renders file input, limits hint and previews container", () => {
    const html = renderToStaticMarkup(
      <AssetsScreen stagedAssets={[]} onAdd={noop} onRemove={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain('data-testid="assets-screen"');
    expect(html).toContain("Fotos y archivos");
    expect(html).toContain("5");
    expect(html).toContain("10");
    expect(html).toContain('type="file"');
  });

  it("shows staged asset metadata and remove affordance", () => {
    const html = renderToStaticMarkup(
      <AssetsScreen
        stagedAssets={[{ id: "a1", name: "foto.jpg", size: 1200, type: "image/jpeg", objectUrl: "blob:a1" }]}
        onAdd={noop}
        onRemove={noop}
        onNext={noop}
        onBack={noop}
      />,
    );
    expect(html).toContain("foto.jpg");
    expect(html).toContain("Quitar");
  });

  it("handles zero assets — still allows continue", () => {
    const html = renderToStaticMarkup(
      <AssetsScreen stagedAssets={[]} onAdd={noop} onRemove={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("Continuar sin archivos");
    expect(html).not.toContain("foto.jpg");
  });

  it("exposes typed navigation: Continuar y Volver", () => {
    const html = renderToStaticMarkup(
      <AssetsScreen stagedAssets={[]} onAdd={noop} onRemove={noop} onNext={noop} onBack={noop} />,
    );
    expect(html).toContain("Continuar sin archivos");
    expect(html).toContain("Volver");
  });
});
