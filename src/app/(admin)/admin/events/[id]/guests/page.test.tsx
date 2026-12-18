import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const redirect = vi.fn((url: string) => { throw new Error(`REDIRECT ${url}`); });
const notFound = vi.fn(() => { throw new Error("NOT_FOUND"); });
const eventRow = vi.fn();
const loadEventGuestList = vi.fn();

vi.mock("next/navigation", () => ({ redirect: (url: string) => redirect(url), notFound: () => notFound(), useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/auth/authorization", () => ({
  getAuthorizedClient: async () => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.maybeSingle = async () => eventRow();
      return chain;
    },
  }),
}));
vi.mock("@/lib/guests/eventGuestList", () => ({ loadEventGuestList: (id: string) => loadEventGuestList(id) }));
vi.mock("@/components/guests/MintGuestsForm", () => ({ MintGuestsForm: ({ eventId }: { eventId: string }) => <div>stub-mint-guests {eventId}</div> }));
vi.mock("@/components/guests/CopyLinkButton", () => ({ CopyLinkButton: () => <div>stub-copy-link</div> }));
vi.mock("@/components/guests/GuestStatusToggle", () => ({ GuestStatusToggle: () => <div>stub-status-toggle</div> }));

import AdminGuestsPage from "./page";

const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe("/admin/events/[id]/guests (#376)", () => {
  beforeEach(() => {
    redirect.mockClear();
    eventRow.mockReset();
    loadEventGuestList.mockReset();
  });

  it("redirects an event that belongs to a project to the order's Invitados tab", async () => {
    eventRow.mockResolvedValue({ data: { id: "e1", name: "Ana y Luis", slug: "ana-luis", project_id: "p1" }, error: null });

    await expect(AdminGuestsPage(params("e1"))).rejects.toThrow("REDIRECT /admin/projects/p1?tab=invitados");
    expect(loadEventGuestList).not.toHaveBeenCalled();
  });

  it("keeps the old page for an event without a project", async () => {
    eventRow.mockResolvedValue({ data: { id: "e2", name: "Evento suelto", slug: "suelto", project_id: null }, error: null });
    loadEventGuestList.mockResolvedValue({ success: true, data: { rows: [], counts: { pending: 0, confirmed: 0, declined: 0, total: 0 } } });

    const html = renderToStaticMarkup(await AdminGuestsPage(params("e2")));

    expect(redirect).not.toHaveBeenCalled();
    expect(loadEventGuestList).toHaveBeenCalledWith("e2");
    expect(html).toContain("Evento suelto");
    expect(html).toContain("stub-mint-guests e2");
    expect(html).toContain("Pendientes: 0");
  });
});
