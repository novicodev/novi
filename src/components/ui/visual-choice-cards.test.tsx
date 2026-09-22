import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GiftIcon, MailIcon } from "lucide-react";

import { VisualChoiceCards } from "./visual-choice-cards";

const options = [
  { value: "cash", label: "Lluvia de sobres", description: "Dinero en sobres.", icon: MailIcon },
  { value: "registry", label: "Mesa de regalos", description: "Lista de regalos.", icon: GiftIcon },
];

describe("VisualChoiceCards", () => {
  it("renders an accessible single-choice card group with a clear selected state", () => {
    const html = renderToStaticMarkup(
      <VisualChoiceCards
        id="gifts"
        label="Regalos"
        value="registry"
        options={options}
        onValueChange={() => {}}
        invalid
        errorId="gifts-error"
      />,
    );

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Regalos"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="gifts-error"');
    expect(html).toContain('data-selected="true"');
    expect(html).toContain("Lluvia de sobres");
    expect(html).toContain("Mesa de regalos");
  });

  it("supports future multiple-choice groups with checkboxes and disabled options", () => {
    const html = renderToStaticMarkup(
      <VisualChoiceCards
        id="services"
        label="Servicios"
        mode="multiple"
        value={["cash"]}
        options={[options[0], { ...options[1], disabled: true }]}
        onValueChange={() => {}}
      />,
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('data-mode="multiple"');
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('data-selected="true"');
    expect(html).toContain("disabled");
  });

  it("renders the compact row treatment without changing radio semantics", () => {
    const html = renderToStaticMarkup(
      <VisualChoiceCards
        id="dress-code"
        label="Vestimenta"
        value="cash"
        options={options}
        onValueChange={() => {}}
        variant="row"
      />,
    );

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain("min-h-11");
    expect(html).toContain('data-selected="true"');
  });
});
