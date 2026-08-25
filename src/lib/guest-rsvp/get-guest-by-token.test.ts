import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getGuestByToken } from "./get-guest-by-token";

function mockClient(rpc: ReturnType<typeof vi.fn>): SupabaseClient {
  return { rpc } as unknown as SupabaseClient;
}

describe("guest-rsvp get-guest-by-token — getGuestByToken", () => {
  it("calls the get_guest_rsvp RPC with the token and maps the identity row", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ guest_name: "Ana", event_id: "evt-1", event_slug: "ana-xv" }],
      error: null,
    });
    const token = "a".repeat(24);

    const identity = await getGuestByToken(mockClient(rpc), token);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("get_guest_rsvp", { p_token: token });
    expect(identity).toEqual({ name: "Ana", eventId: "evt-1", eventSlug: "ana-xv" });
  });

  it("returns null when the RPC returns no rows (unknown token / unpublished event)", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });

    const identity = await getGuestByToken(mockClient(rpc), "b".repeat(24));

    expect(rpc).toHaveBeenCalledWith("get_guest_rsvp", { p_token: "b".repeat(24) });
    expect(identity).toBeNull();
  });

  it("returns null when the RPC errors (graceful degradation)", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "boom", code: "42P01" },
    });

    const identity = await getGuestByToken(mockClient(rpc), "c".repeat(24));

    expect(identity).toBeNull();
  });

  it("maps only the first row when the RPC returns several", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { guest_name: "Ana", event_id: "evt-1", event_slug: "ana-xv" },
        { guest_name: "Juan", event_id: "evt-1", event_slug: "ana-xv" },
      ],
      error: null,
    });

    const identity = await getGuestByToken(mockClient(rpc), "d".repeat(24));

    expect(identity).toEqual({ name: "Ana", eventId: "evt-1", eventSlug: "ana-xv" });
  });
});
