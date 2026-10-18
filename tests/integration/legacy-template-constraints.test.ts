import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, serviceClient, uniqueSlug } from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

const VALID_IDS = ["basic-event-v1", "editorial-calida-v1", "elegante-v1"] as const;
const UNKNOWN_ID = "unknown-v99";

/** Historical database CHECK is intentionally unchanged. Retired keys remain
 * SQL-compatible until a separate reviewed data cleanup; app validation rejects
 * Elegante. This suite protects migration history, not current availability. */
describe("events.template CHECK retains historical allowed keys", () => {
  let admin: SupabaseClient;
  let service: SupabaseClient;
  const createdIds: string[] = [];

  beforeAll(async () => {
    admin = await adminClient();
    service = serviceClient();
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      const { error } = await service.from("events").delete().in("id", createdIds);
      expect(error).toBeNull();
    }
  });

  it.each(VALID_IDS)("inserts an event with template=%s (CHECK allows it)", async (template) => {
    const config = buildPublishableConfig(`CHECK ${template}`);
    const { data, error } = await admin
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template,
        status: "draft",
        draft_config: config,
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    expect(data?.id).toBeTruthy();
    createdIds.push(data!.id);
  });

  it("rejects an unknown template key via the CHECK (23514 — second defense)", async () => {
    const config = buildPublishableConfig("CHECK unknown");
    const { data, error } = await admin
      .from("events")
      .insert({
        name: config.event.name,
        slug: uniqueSlug(config.event.slug),
        type: "event",
        template: UNKNOWN_ID,
        status: "draft",
        draft_config: config,
      })
      .select("id")
      .single();
    expect(error).not.toBeNull();
    expect(error?.code).toBe("23514");
    expect(data).toBeNull();
  });
});