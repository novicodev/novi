import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getNoviRsvpState, submitNoviRsvp } from "./novi-rsvp";

const token = "a".repeat(24);
function client(data: unknown = null, error: unknown = null) {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, supabase: { rpc } as unknown as SupabaseClient };
}
describe("existing Novi RSVP transport", () => {
  it("passes only the token, slug and allowed response to the existing RPC", async () => {
    const read = client([{ guest_name: "Nombre literal", treatment: "fam", cupos: 3, status: "pending" }]);
    expect(await getNoviRsvpState(read.supabase, token, "project-a")).toEqual({ name: "Nombre literal", treatment: "fam", cupos: 3, status: "pending" });
    expect(read.rpc).toHaveBeenCalledWith("get_guest_rsvp_state", { p_token: token, p_slug: "project-a" });
    for (const status of ["confirmed", "declined"] as const) {
      const write = client([{ status }]);
      expect(await submitNoviRsvp(write.supabase, token, "project-a", status)).toBe(status);
      expect(write.rpc).toHaveBeenCalledWith("submit_guest_rsvp", { p_token: token, p_slug: "project-a", p_status: status });
    }
  });
  it("short-circuits malformed/absent tokens and missing slug", async () => {
    const transport = client();
    for (const value of ["", "invalid", "!".repeat(24)]) {
      expect(await getNoviRsvpState(transport.supabase, value, "project-a")).toBeNull();
      expect(await submitNoviRsvp(transport.supabase, value, "project-a", "confirmed")).toBeNull();
    }
    expect(await getNoviRsvpState(transport.supabase, token, "")).toBeNull();
    expect(transport.rpc).not.toHaveBeenCalled();
  });
  it.each([[[], null], [null, { message: "RPC failure" }]])("does not turn missing or failed RPC results into a successful response", async (data, error) => {
    const transport = client(data, error);
    expect(await getNoviRsvpState(transport.supabase, token, "project-a")).toBeNull();
    expect(await submitNoviRsvp(transport.supabase, token, "project-a", "confirmed")).toBeNull();
  });
});
