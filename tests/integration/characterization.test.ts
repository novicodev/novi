import { describe, it, expect } from "vitest";
import { anonClient, adminClient, serviceClient, uniqueSlug } from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

/**
 * R4 "Characterization Tests Pin Known Findings" — this file concentrates
 * the characterization IDs and their pinned behavior, cross-referencing the
 * specs that exercise them. `grep -rn "@characterization" tests/` must find
 * CHAR-001 here and CHAR-002 in the e2e spec (resolved). The mirror table
 * ID→description lives in README "Testing".
 *
 * @characterization CHAR-001 — updateDraftConfig returns success for a
 * nonexistent event id (no affected-row check). Pinned in
 * draft-config-rows.test.ts. Fix futuro: verificar ≥1 fila afectada.
 *
 * CHAR-002 was pinned here and in e2e/characterization.spec.ts: anonymous
 * visitors could receive `draft_config` for a published event (RLS is
 * ROW-level only — no column security). Resolved by fix-char002-draft-leak
 * (2026-08-24): column-level revoke of `draft_config` from `anon` (migration
 * 20260824000006) + editor-page auth gate. The assertions below are the
 * consciously INVERTED regression: no-leak (42501 / admin still OK), per
 * requirement "Characterization Tests Pin Known Findings".
 */
describe("characterization: CHAR-001 pinned, CHAR-002 fixed (no-leak)", () => {
  it("CHAR-002 fixed: anonymous SELECT of draft_config is denied, admin still reads it", async () => {
    const service = serviceClient();
    const config = buildPublishableConfig("CHAR-002 db");
    const { data, error } = await service
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: "basic-event-v1",
        status: "published",
        draft_config: config,
        published_config: config,
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    const eventId = data!.id;

    // Anon explicit select of draft_config → column privilege denied (42501).
    const anon = anonClient();
    const { data: draft, error: anonErr } = await anon
      .from("events")
      .select("draft_config")
      .eq("id", eventId)
      .maybeSingle();
    expect(anonErr).not.toBeNull();
    expect((anonErr as { code?: string } | null)?.code).toBe("42501");
    expect(draft).toBeNull();

    // Anon non-sensitive projection still resolves (published surface intact).
    const { data: row, error: safeErr } = await anon
      .from("events")
      .select("id, status, published_config")
      .eq("id", eventId)
      .single();
    expect(safeErr).toBeNull();
    expect(row?.status).toBe("published");
    expect(row?.published_config).toEqual(config);

    // Admin reads draft_config — regression against revoking the wrong role.
    const admin = await adminClient();
    const { data: adminRow, error: adminErr } = await admin
      .from("events")
      .select("draft_config")
      .eq("id", eventId)
      .maybeSingle();
    expect(adminErr).toBeNull();
    expect(adminRow?.draft_config).toEqual(config);
  });
});