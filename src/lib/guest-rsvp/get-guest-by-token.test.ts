import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getGuestByToken, resolveIdentityName } from "./get-guest-by-token";

function mockClient(rpc: ReturnType<typeof vi.fn>): SupabaseClient {
  return { rpc } as unknown as SupabaseClient;
}

describe("guest-rsvp get-guest-by-token — getGuestByToken", () => {
  it("calls the get_guest_rsvp RPC with the token and maps the identity row", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ guest_name: "Ana", slug: "ana-xv", treatment: "a" }],
      error: null,
    });
    const token = "a".repeat(24);

    const result = await getGuestByToken(mockClient(rpc), token);

    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("get_guest_rsvp", { p_token: token });
    expect(result).toEqual({
      ok: true,
      data: { name: "Ana", slug: "ana-xv", treatment: "a" },
    });
  });

  it("maps a null treatment from the RPC row", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [{ guest_name: "Juan", slug: "juan-xv", treatment: null }],
      error: null,
    });

    const result = await getGuestByToken(mockClient(rpc), "f".repeat(24));

    expect(result).toEqual({
      ok: true,
      data: { name: "Juan", slug: "juan-xv", treatment: null },
    });
  });

  it("returns not_found when the RPC returns no rows (unknown token)", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [], error: null });

    const result = await getGuestByToken(mockClient(rpc), "b".repeat(24));

    expect(rpc).toHaveBeenCalledWith("get_guest_rsvp", { p_token: "b".repeat(24) });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });

  it("returns rpc_error when the RPC returns a Postgrest error — NOT not_found", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "boom", code: "42P01" },
    });

    const result = await getGuestByToken(mockClient(rpc), "c".repeat(24));

    expect(result).toEqual({ ok: false, reason: "rpc_error" });
  });

  it("returns rpc_error when the RPC rejects (network failure) — NOT not_found", async () => {
    const rpc = vi.fn().mockRejectedValue(new Error("network down"));

    const result = await getGuestByToken(mockClient(rpc), "d".repeat(24));

    expect(result).toEqual({ ok: false, reason: "rpc_error" });
  });

  it("short-circuits a malformed token to not_found without calling the RPC", async () => {
    const rpc = vi.fn();

    const result = await getGuestByToken(mockClient(rpc), "too-short");

    expect(rpc).not.toHaveBeenCalled();
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });

  it("maps only the first row when the RPC returns several", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        { guest_name: "Ana", slug: "ana-xv", treatment: "a" },
        { guest_name: "Juan", slug: "ana-xv", treatment: null },
      ],
      error: null,
    });

    const result = await getGuestByToken(mockClient(rpc), "e".repeat(24));

    expect(result).toEqual({
      ok: true,
      data: { name: "Ana", slug: "ana-xv", treatment: "a" },
    });
  });
});

describe("guest-rsvp resolveIdentityName — page binding for the RSC carve-out", () => {
  it("returns the name when the resolved identity belongs to the requested slug", () => {
    expect(
      resolveIdentityName(
        { ok: true, data: { name: "Ana", slug: "ana-xv", treatment: "a" } },
        "ana-xv"
      )
    ).toBe("Ana");
  });

  it("returns null when the resolved identity belongs to a DIFFERENT slug", () => {
    expect(
      resolveIdentityName(
        { ok: true, data: { name: "Ana", slug: "ana-xv", treatment: null } },
        "otro-evento"
      )
    ).toBeNull();
  });

  it("returns null when the token did not resolve (not_found)", () => {
    expect(resolveIdentityName({ ok: false, reason: "not_found" }, "ana-xv")).toBeNull();
  });

  it("returns null when the RPC failed (rpc_error) — never a partial identity", () => {
    expect(resolveIdentityName({ ok: false, reason: "rpc_error" }, "ana-xv")).toBeNull();
  });
});