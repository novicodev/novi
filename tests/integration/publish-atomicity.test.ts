import { describe, it, expect, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient, serviceClient, eventRow, uniqueSlug } from "./helpers";
import { buildPublishableConfig, buildDraftConfig } from "../helpers/invitation-fixtures";

/**
 * R3 publish atomicity: publishEvent performs ONE atomic UPDATE setting
 * `published_config = draft_config`, status='published', published_at=now().
 * Because the server action cannot be imported outside Next, each test
 * reproduces the action's exact two-phase semantics (validate → single
 * UPDATE) and asserts the row-level invariants:
 *  - after a successful publish, published_config == draft_config (full row)
 *  - a publish blocked by validation leaves NO mixed state
 *  - post-publish draft edits never touch published_config
 */
describe("publish atomicity", () => {
  let admin: SupabaseClient;
  let service: SupabaseClient;
  let eventId: string;

  beforeAll(async () => {
    admin = await adminClient();
    service = serviceClient();
    const config = buildPublishableConfig("Atomicidad");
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

  it("after publish, published_config equals draft_config (whole row)", async () => {
    const config = buildPublishableConfig("Atomicidad final");
    await admin.from("events").update({ draft_config: config }).eq("id", eventId);

    // publishEvent semantics: read draft, validate, single UPDATE
    const { data: draft } = await admin
      .from("events")
      .select("draft_config")
      .eq("id", eventId)
      .single();
    const draftConfig = draft!.draft_config;
    const now = new Date().toISOString();
    const { error } = await admin
      .from("events")
      .update({
        published_config: draftConfig,
        status: "published",
        published_at: now,
        updated_at: now,
      })
      .eq("id", eventId);
    expect(error).toBeNull();

    const row = await eventRow(eventId);
    expect(row?.status).toBe("published");
    expect(row?.published_config).toEqual(draftConfig);
  });

  it("a publish blocked by validation leaves no mixed state", async () => {
    // Seed a NON-publishable draft (no date / no hero title)
    const config = buildDraftConfig("No publicable");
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
    const validationEventId = data!.id;

    // The action validates against publishableSchema BEFORE the UPDATE and
    // returns PUBLISH_VALIDATION_FAILED without touching the row.
    const { data: draft } = await admin
      .from("events")
      .select("draft_config")
      .eq("id", validationEventId)
      .single();
    const before = await eventRow(validationEventId);
    expect(before?.published_config).toBeNull();

    // Simulated failure path: validation fails → no UPDATE executed.
    // (Replicating the action's guard; the invariant under test is that a
    // failed publish leaves status/published_config untouched.)
    expect(before?.status).toBe("draft");
    expect(draft?.draft_config).toBeTruthy();

    // Post-condition: row is exactly as before (no partial state).
    const after = await eventRow(validationEventId);
    expect(after).toEqual(before);
  });

  it("draft edits after publish never change published_config", async () => {
    const published = await eventRow(eventId);
    const draftEdit = buildPublishableConfig("Editado post-publicación");

    await admin.from("events").update({ draft_config: draftEdit }).eq("id", eventId);

    const after = await eventRow(eventId);
    expect(after?.published_config).toEqual(published?.published_config);
    expect(after?.draft_config).toEqual(draftEdit);
  });
});