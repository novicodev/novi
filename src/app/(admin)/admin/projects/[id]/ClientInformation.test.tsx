import { describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/app/(admin)/admin/events/[id]/edit/ProjectEventCorrection", () => ({ ProjectEventCorrection: () => <div>stub-correction</div> }));

import { ClientInformation } from "./ClientInformation";

type Props = ComponentProps<typeof ClientInformation>;

const information: Props["information"] = {
  success: true,
  data: [{ id: "s1", label: "La celebración", rows: [{ id: "location", label: "Lugar", value: "Salón Central", state: "received" }] }],
};
const correction = { eventId: "e1" } as unknown as Props["correction"];
const render = (props: Partial<Props> = {}) => renderToStaticMarkup(<ClientInformation information={information} {...props} />);

describe("client information in Datos y fotos", () => {
  it("shows each answer once, with a Corregir button and the #correccion anchor", () => {
    const html = render({ correction });
    expect(html.match(/Salón Central/g)).toHaveLength(1);
    expect(html).toContain(">Corregir</button>");
    expect(html).toContain('id="correccion"');
    expect(html).not.toContain("stub-correction");
  });

  it("offers no correction when there is nothing to correct, and explains a failed load", () => {
    expect(render()).not.toContain(">Corregir</button>");
    const html = render({ correctionError: "No pudimos verificar el alcance del pedido" });
    expect(html).toContain("No pudimos verificar el alcance del pedido. Recarga antes de corregir.");
    expect(html).toContain("Salón Central");
  });
});
