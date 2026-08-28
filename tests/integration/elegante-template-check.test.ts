import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, serviceClient, uniqueSlug } from "./helpers";
import { buildPublishableConfig } from "../helpers/invitation-fixtures";

const VALID_IDS = ["basic-event-v1", "editorial-calida-v1", "elegante-v1"] as const;
const UNKNOWN_ID = "unknown-v99";

/**
 * events.template CHECK constraint (spec: template-elegante-v1 R5 +
 * event-management): the migration extends events_template_check to the 3
 * registry keys; the CHECK is the DB second line of defense behind the Zod
 * TemplateIdSchema validation in createEvent.
 *
 * Order-independence: the migration's original "pre-rows proof" (asserting 0
 * rows with template='elegante-v1' before the constraint shipped) was a
 * PRE-MERGE gate for the elegante migration and no longer holds on a shared
 * local stack — other suites (e.g. the e2e create-edit-publish "caso2" flow)
 * legitimately create elegante-v1 events. The suite therefore scopes its
 * state to its own run-unique fixtures (uniqueSlug) and cleans them up in
 * afterAll.
 */
describe("events.template CHECK accepts the three registry keys", () => {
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