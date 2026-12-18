import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AdminRequestsPage from "./page";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/lib/actions/service-request-admin", () => ({ listServiceRequests: mocks.list }));

describe("requests list (#378)", () => {
  it("links a converted request to its order", async () => {
    mocks.list.mockResolvedValue({ success: true, data: [
      { id: "r1", public_ref: "NOV-1", status: "converted", contact_name: "Ana", event_type: "boda", created_at: "2026-10-01T00:00:00Z", project_id: "p-1" },
      { id: "r2", public_ref: "NOV-2", status: "new", contact_name: "Luis", event_type: "xv", created_at: "2026-10-01T00:00:00Z", project_id: null },
    ] });
    const html = renderToStaticMarkup(await AdminRequestsPage({}));
    expect(html).toContain('href="/admin/projects/p-1"');
    expect(html).toContain("Ver pedido");
    expect(html.match(/Ver pedido/g)?.length).toBe(2); // mobile card + desktop row, only for r1
  });
});
