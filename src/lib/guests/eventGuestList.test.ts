import { beforeEach, describe, expect, it, vi } from "vitest";

const listGuests = vi.fn();
const implementation = vi.fn();
const eventRow = vi.fn();

vi.mock("@/lib/actions/guests", () => ({ listGuests: (id: string) => listGuests(id) }));
vi.mock("@/lib/supabase/server", () => ({
  createServiceRoleClient: () => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ["select", "eq", "order", "limit"]) chain[method] = () => chain;
      chain.maybeSingle = async () => (table === "events" ? eventRow() : implementation());
      return chain;
    },
  }),
}));

import { loadEventGuestList } from "./eventGuestList";

const guest = { id: "g1", slug: "ana-luis", token: "tok1", name: "Familia Gómez", email: null, phone: null, cupos: 2, treatment: "fam", status: "pending", created_at: "", updated_at: "" };

describe("loadEventGuestList (#376)", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://novi.test");
    listGuests.mockReset();
    implementation.mockReset();
    eventRow.mockReset();
  });

  it("builds each guest's RSVP link on the public slug and keeps the counts", async () => {
    listGuests.mockResolvedValue({ success: true, data: { guests: [guest], counts: { pending: 1, confirmed: 0, declined: 0, total: 1 }, slug: "ana-luis" } });
    eventRow.mockResolvedValue({ data: { project_id: "p1" } });
    implementation.mockResolvedValue({ data: null });

    const result = await loadEventGuestList("e1");

    expect(listGuests).toHaveBeenCalledWith("e1");
    expect(result).toEqual({
      success: true,
      data: { rows: [{ ...guest, link: "https://novi.test/ana-luis?invitacion=tok1" }], counts: { pending: 1, confirmed: 0, declined: 0, total: 1 } },
    });
  });

  it("uses the project's Astro deployment for the link when there is one", async () => {
    listGuests.mockResolvedValue({ success: true, data: { guests: [guest], counts: { pending: 1, confirmed: 0, declined: 0, total: 1 }, slug: "ana-luis" } });
    eventRow.mockResolvedValue({ data: { project_id: "p1" } });
    implementation.mockResolvedValue({ data: { deployment_ref: "https://ana-luis.vercel.app", route_ref: "boda" } });

    const result = await loadEventGuestList("e1");

    expect(result.success && result.data.rows[0].link).toBe("https://ana-luis.vercel.app/boda?invitacion=tok1");
  });

  it("returns the listGuests failure unchanged", async () => {
    listGuests.mockResolvedValue({ success: false, error: "RSVP Novi y gestión de invitados no habilitados", code: "DB_ERROR" });

    expect(await loadEventGuestList("e1")).toEqual({ success: false, error: "RSVP Novi y gestión de invitados no habilitados", code: "DB_ERROR" });
  });
});
