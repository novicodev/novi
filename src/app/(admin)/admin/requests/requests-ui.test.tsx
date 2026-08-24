import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RequestActions } from "./RequestActions";

describe("admin requests UI contract", () => {
  it("exposes status, internal note, and manual event association controls", () => {
    const html = renderToStaticMarkup(<RequestActions id="r1" status="qualified" eventId="e1" />);
    expect(html).toContain("Estado de la solicitud");
    expect(html).toContain("Nota interna");
    expect(html).toContain("Asociar evento existente");
    expect(html).not.toContain("draft_config");
  });
});
