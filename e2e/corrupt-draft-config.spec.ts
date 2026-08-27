import { expect, test } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId } from "./helpers/naming";
import { loadTestEnv } from "../tests/helpers/test-env";

/**
 * Explicit invalid-config state (spec: config-migration — "No Silent Draft
 * Reset", task 3.5). ISOLATED spec file: seeding a corrupt draft exercises a
 * deliberate data-corruption path, so it lives apart from the 4 editor specs
 * and can never gate them with flakiness.
 *
 * GIVEN an event whose draft_config is hard-invalid (fails migration+parse)
 * WHEN the admin opens the edit page
 * THEN an explicit invalid-config panel is shown (never a silent reset to
 * defaultConfig), and the stored draft_config remains byte-identical.
 */

/** Corrupt blob: v0 (no version) AND hard-invalid shape (event null). */
const CORRUPT_DRAFT = {
  event: null,
  hero: 42,
  corruptSeed: true,
};

function serviceClient(): SupabaseClient {
  const env = loadTestEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
}

test.describe("corrupt draft config", () => {
  test("edit page shows the explicit invalid-config state and never rewrites the draft", async ({
    page,
  }) => {
    const service = serviceClient();
    const runId = makeRunId();
    const slug = `corrupto-${runId}`;

    // Seed a draft whose draft_config cannot parse even after migration.
    const { data: seeded, error: seedError } = await service
      .from("events")
      .insert({
        name: `Corrupto ${runId}`,
        slug,
        type: "event",
        template: "basic-event-v1",
        status: "draft",
        draft_config: CORRUPT_DRAFT,
      })
      .select("id")
      .single();
    expect(seedError).toBeNull();
    const eventId = seeded!.id as string;

    try {
      await loginAsAdmin(page);
      await page.goto(`/admin/events/${eventId}/edit`);

      // Explicit invalid-config panel — the editor shell never mounts.
      const invalidPanel = page.getByTestId("config-invalid");
      await expect(invalidPanel).toBeVisible();
      await expect(invalidPanel).toContainText("Configuración inválida");
      await expect(page.getByTestId("editor-shell")).toHaveCount(0);

      // No silent data fix: the stored draft is byte-identical to the seed.
      const { data: row, error: readError } = await service
        .from("events")
        .select("draft_config")
        .eq("id", eventId)
        .maybeSingle();
      expect(readError).toBeNull();
      expect(row?.draft_config).toEqual(CORRUPT_DRAFT);
    } finally {
      await service.from("events").delete().eq("id", eventId);
    }
  });
});
