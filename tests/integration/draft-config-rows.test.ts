import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, serviceClient, uniqueSlug } from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

const NONEXISTENT_ID = "00000000-0000-4000-8000-000000000000";

/**
 * @characterization CHAR-001 — updateDraftConfig returns success for a
 * nonexistent event id (it never verifies affected rows).
 * Hallazgo (exploration §F): la action hace
 * `supabase.from("events").update({ draft_config }).eq("id", eventId)` sin
 * `.select()` y sin comprobar filas afectadas — con un id inexistente el
 * UPDATE afecta 0 filas y la action devuelve `{ success: true }`.
 * Fix futuro: verificar ≥1 fila afectada (si 0 → NOT_FOUND). Al corregirlo,
 * el test de "id inexistente" DEBE revertirse conscientemente.
 * Ver requirement "Characterization Tests Pin Known Findings" en
 * openspec/specs/test-safety-net/spec.md.
 */
describe("updateDraftConfig row semantics", () => {
  let admin: SupabaseClient;
  let service: SupabaseClient;
  let eventId: string;

  beforeAll(async () => {
    admin = await adminClient();
    service = serviceClient();
    const config = buildPublishableConfig("Filas afectadas");
    const { data, error } = await admin
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: config,
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    eventId = data!.id;
  });

  it("persisting a valid draft for an EXISTING id really affects ≥1 row", async () => {
    const next = buildPublishableConfig("Filas afectadas v2");
    // The action omits .select; adding it here PROVES the affected-row count.
    const { data, error } = await admin
      .from("events")
      .update({ draft_config: next })
      .eq("id", eventId)
      .select("id");
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].id).toBe(eventId);

    const row = await service.from("events").select("draft_config").eq("id", eventId).single();
    expect(row.error).toBeNull();
    expect(row.data?.draft_config).toEqual(next);
  });

  it("CHAR-001: nonexistent id still returns success (0 rows affected)", async () => {
    // Reproduces the action's EXACT query shape (no .select) against an id
    // that cannot exist. Pinned current behavior — see header block.
    const { error } = await admin
      .from("events")
      .update({ draft_config: buildPublishableConfig("Fantasma") })
      .eq("id", NONEXISTENT_ID);
    expect(error).toBeNull();
  });
});