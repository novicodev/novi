import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("./pixel", () => ({ trackContact: vi.fn() }));
import { trackContact } from "./pixel";
import { WhatsAppContactLink } from "./WhatsAppContactLink";

const props = { href: "https://wa.me/573000000000?text=Hola", className: "boton", children: "Escribir por WhatsApp" };
beforeEach(() => vi.mocked(trackContact).mockClear());

describe("public WhatsApp links", () => {
  it("counts one Contact per click, with a new ID each time and none on render", () => {
    const link = WhatsAppContactLink(props) as ReactElement<{ onClick: () => void }>;
    expect(trackContact).not.toHaveBeenCalled();
    link.props.onClick();
    link.props.onClick();
    const ids = vi.mocked(trackContact).mock.calls.map(([id]) => id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
  it("stays a plain link that works without analytics", () => {
    const html = renderToStaticMarkup(<WhatsAppContactLink {...props} />);
    expect(html).toContain('href="https://wa.me/573000000000?text=Hola"');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain("(abre en otra pestaña)");
  });
});
