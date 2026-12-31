import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { OrderHeader } from "./OrderHeader";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>,
}));

const inDesign = { status: "in_design", label: "En diseño", hasUnpublishedChanges: false } as const;

function render(props: Partial<React.ComponentProps<typeof OrderHeader>> = {}) {
  return renderToStaticMarkup(
    <OrderHeader
      customerName="Ana Pérez"
      slug="ana-y-luis"
      eventHeadline="Boda · 14 feb 2027"
      status={inDesign}
      action={{ label: "Abrir diseño", href: "/admin/projects/p#produccion", external: false }}
      {...props}
    />,
  );
}

describe("OrderHeader", () => {
  it("links to the Chatwoot conversation only when one is linked", () => {
    expect(render()).not.toContain("Abrir conversación");
    const html = render({ conversationUrl: "https://app.chatwoot.com/app/accounts/42/contacts/9" });
    expect(html).toContain('href="https://app.chatwoot.com/app/accounts/42/contacts/9"');
    expect(html).toContain("Abrir conversación");
    expect(html).toContain('rel="noreferrer"');
  });

  it("shows the client, the event and a five-step bar with the current step marked", () => {
    const html = render();
    expect(html).toContain("Ana Pérez");
    expect(html).toContain("Boda · 14 feb 2027");
    expect(html.match(/data-step-state=/g)).toHaveLength(5);
    expect(html.match(/data-step-state="done"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-current="step"[^>]*data-step-state="current"[^>]*>[\s\S]*?En diseño/);
    expect(html.match(/data-step-state="pending"/g)).toHaveLength(2);
  });

  it("renders exactly one next-action button", () => {
    const html = render();
    expect(html.match(/data-next-action/g)).toHaveLength(1);
    expect(html).toContain('href="/admin/projects/p#produccion"');
    expect(html).toContain("Abrir diseño");
    expect(html).not.toContain('target="_blank"');
  });

  it("opens the public invitation in a new tab", () => {
    const html = render({
      status: { status: "published", label: "Publicada", hasUnpublishedChanges: true },
      action: { label: "Ver invitación", href: "/ana-y-luis", external: true },
    });
    expect(html).toContain('target="_blank"');
    expect(html).toContain("Cambios sin publicar");
    expect(html.match(/data-step-state="done"/g)).toHaveLength(4);
  });

  it("keeps a cancelled order off the bar and offers no action", () => {
    const html = render({ status: { status: "cancelled", label: "Cancelado", hasUnpublishedChanges: false }, action: null });
    expect(html).toContain("Cancelado");
    expect(html).not.toContain("data-step-state");
    expect(html).not.toContain("data-next-action");
  });

  it("falls back to the slug when the client is unknown and says when status cannot be verified", () => {
    const html = render({ customerName: null, status: null, action: null });
    expect(html).toContain("/ana-y-luis");
    expect(html).toContain("No pudimos calcular el estado");
    expect(html).not.toContain("data-next-action");
  });
});
