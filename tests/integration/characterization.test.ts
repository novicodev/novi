import { describe, it, expect } from "vitest";
import { anonClient, serviceClient, uniqueSlug } from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

/**
 * R4 "Characterization Tests Pin Known Findings" — this file concentrates
 * the characterization IDs and their current pinned behavior, cross-
 * referencing the specs that exercise them. `grep -rn "@characterization"
 * tests/` must find CHAR-001 and CHAR-002 here (and CHAR-002 again in
 * e2e/characterization.spec.ts). The mirror table ID→description lives in
 * README "Testing".
 *
 * @characterization CHAR-001 — updateDraftConfig returns success for a
 * nonexistent event id (no affected-row check). Pinned in
 * draft-config-rows.test.ts. Fix futuro: verificar ≥1 fila afectada.
 * @characterization CHAR-002 — anonymous visitors can receive `draft_config`
 * for a published event. Root cause is RLS being ROW-level only (no column
 * security): anon SELECT on a published row returns EVERY column including
 * draft_config. The E2E spec (e2e/characterization.spec.ts) pins the leak
 * through the editor route payload; this test pins it at the DB layer.
 * Fix futuro: column-level security / separar draft en tabla o columna
 * restringida; al aterrizar, ambos tests se revierten conscientemente.
 */
describe("characterization: CHAR-001/CHAR-002 pinned at DB layer", () => {
  it("CHAR-002: anonymous SELECT of a published event exposes draft_config", async () => {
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

    // Anon read is allowed by `events public can read published only`…
    const anon = anonClient();
    const { data: row, error: anonErr } = await anon
      .from("events")
      .select("id, status, draft_config, published_config")
      .eq("id", data!.id)
      .single();
    expect(anonErr).toBeNull();
    expect(row?.status).toBe("published");
    // …but RLS has no column control: draft_config travels with the row.
    expect(row?.draft_config).toEqual(config);
  });
});