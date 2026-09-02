import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ReviewScreen } from "./ReviewScreen";

const noop = () => {};

describe("ReviewScreen — brief + assets snapshot (PR2 task 2.2)", () => {
  it("shows read-only snapshot with brief and staged assets", () => {
    const html = renderToStaticMarkup(
      <ReviewScreen
        eventType="boda"
        customer={{ name: "Ana", email: "a@example.com", phone: "" }}
        answers={{ date: "2030-06-15", coupleNames: "Ana y Luis" }}
        packageId="pkg-1"
        templateId="tpl-1"
        onPackageChange={noop}
        onTemplateChange={noop}
        packages={[{ id: "pkg-1", name: "Básico", price: 100, capabilities: ["rsvp"] }]}
        templates={[{ id: "tpl-1", name: "Clásica", definition_ref: "ref" }]}
        idempotencyKey="k"
        onBack={noop}
        onCreated={noop}
        briefAnswers={{ title: "Mi proyecto", summary: "Resumen breve", visualPreferences: ["minimalista"] } as unknown as Record<string, unknown>}
        stagedAssets={[{ id: "a1", name: "foto.jpg", size: 1200, type: "image/jpeg", objectUrl: "blob:a1" }]}
      />,
    );
    expect(html).toContain('data-testid="review-screen"');
    expect(html).toContain("Mi proyecto");
    expect(html).toContain("foto.jpg");
    expect(html).toContain("Brief de diseño");
  });

  it("renders zero assets state without error", () => {
    const html = renderToStaticMarkup(
      <ReviewScreen
        eventType="boda"
        customer={{ name: "Ana", email: "", phone: "" }}
        answers={{}}
        packageId={null}
        templateId={null}
        onPackageChange={noop}
        onTemplateChange={noop}
        packages={[]}
        templates={[]}
        idempotencyKey="k"
        onBack={noop}
        onCreated={noop}
        briefAnswers={{}}
        stagedAssets={[]}
      />,
    );
    expect(html).not.toContain("foto.jpg");
    expect(html).toContain("Revisar");
  });
});
