import { describe, expect, it } from "vitest";
import { buildGuestUpdatePatch } from "../supabase/functions/guest-admin/guest-update.ts";

/**
 * Unit tests for the PURE `update_guest` request validator of the
 * `guest-admin` Edge Function (supabase/functions/guest-admin/guest-update.ts).
 * Deno-free, like parse.ts/token.ts — the Deno entry (index.ts) is not
 * testable under vitest; it only wires this patch into the Supabase update.
 * Error strings are API contract and asserted verbatim.
 */
describe("guest-admin edge guest-update — buildGuestUpdatePatch", () => {
  it("builds a name-only patch (trimmed)", () => {
    expect(buildGuestUpdatePatch({ id: "g1", name: "  Ana Pérez  " })).toEqual({
      ok: true,
      patch: { name: "Ana Pérez" },
    });
  });

  it("builds a cupos-only patch", () => {
    expect(buildGuestUpdatePatch({ id: "g1", cupos: 4 })).toEqual({
      ok: true,
      patch: { cupos: 4 },
    });
  });

  it("builds a treatment-only patch", () => {
    expect(buildGuestUpdatePatch({ id: "g1", treatment: "fam" })).toEqual({
      ok: true,
      patch: { treatment: "fam" },
    });
  });

  it("accepts an explicit null treatment (clears the column) and combined patches", () => {
    expect(buildGuestUpdatePatch({ id: "g1", treatment: null })).toEqual({
      ok: true,
      patch: { treatment: null },
    });
    // Todos los campos juntos — orden del patch irrelevante para el contrato.
    const result = buildGuestUpdatePatch({
      id: "  g1  ",
      name: "Ana",
      cupos: 2,
      treatment: "grupo",
    });
    expect(result).toEqual({
      ok: true,
      patch: { name: "Ana", cupos: 2, treatment: "grupo" },
    });
  });

  it("rejects a missing, empty, whitespace-only or non-string id", () => {
    for (const body of [{}, { id: "" }, { id: "   " }, { id: 42 }, { id: null }]) {
      expect(buildGuestUpdatePatch(body)).toEqual({
        ok: false,
        error: "Missing or invalid id",
        code: "BAD_REQUEST",
      });
    }
  });

  it("rejects empty/whitespace names and non-string names", () => {
    for (const name of ["", "   ", 42, null]) {
      expect(buildGuestUpdatePatch({ id: "g1", name })).toEqual({
        ok: false,
        error: "Invalid name (1-120 chars)",
        code: "BAD_REQUEST",
      });
    }
  });

  it("rejects a name over 120 chars", () => {
    expect(buildGuestUpdatePatch({ id: "g1", name: "a".repeat(120) }).ok).toBe(true);
    expect(buildGuestUpdatePatch({ id: "g1", name: "a".repeat(121) })).toEqual({
      ok: false,
      error: "Invalid name (1-120 chars)",
      code: "BAD_REQUEST",
    });
  });

  it("rejects invalid cupos (0, -2, 1000, 3.5, \"abc\")", () => {
    for (const cupos of [0, -2, 1000, 3.5, "abc"]) {
      expect(buildGuestUpdatePatch({ id: "g1", cupos })).toEqual({
        ok: false,
        error: "Invalid cupos (1-999)",
        code: "BAD_REQUEST",
      });
    }
  });

  it("rejects an invalid treatment value (x) but accepts all four keys", () => {
    expect(buildGuestUpdatePatch({ id: "g1", treatment: "x" })).toEqual({
      ok: false,
      error: "Invalid treatment (a|d|fam|grupo or null)",
      code: "BAD_REQUEST",
    });
    expect(buildGuestUpdatePatch({ id: "g1", treatment: "A" })).toEqual({
      ok: false,
      error: "Invalid treatment (a|d|fam|grupo or null)",
      code: "BAD_REQUEST",
    });
    for (const treatment of ["a", "d", "fam", "grupo"]) {
      expect(buildGuestUpdatePatch({ id: "g1", treatment })?.ok).toBe(true);
    }
  });

  it("returns Nothing to update for a valid id without any field", () => {
    expect(buildGuestUpdatePatch({ id: "g1" })).toEqual({
      ok: false,
      error: "Nothing to update",
      code: "BAD_REQUEST",
    });
  });

  it("ignores unknown extra fields (and unknown-only bodies are Nothing to update)", () => {
    expect(
      buildGuestUpdatePatch({ id: "g1", name: "Ana", email: "ana@x.com", extra: 1 })
    ).toEqual({ ok: true, patch: { name: "Ana" } });
    expect(buildGuestUpdatePatch({ id: "g1", status: "confirmed" })).toEqual({
      ok: false,
      error: "Nothing to update",
      code: "BAD_REQUEST",
    });
  });
});
