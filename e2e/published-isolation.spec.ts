import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loadTestEnv } from "../tests/helpers/test-env";
import { buildPublishableConfig } from "../tests/helpers/invitation-fixtures";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * R5 "Published isolation and 404" (task 2.4):
 * - After publishing, modifying the DRAFT must NOT change what anonymous
 *   visitors see at /{slug} — only published_config is served.
 * - A slug that was never published 404s for anonymous visitors.
 * Events are seeded through the service role because the admin no longer
 * creates legacy events (PR #260); editing and publishing still go through the
 * legacy editor UI. Anonymous checks run in a cookie-less context.
 */
function serviceClient() {
  const env = loadTestEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

async function seedDraftEvent(title: string) {
  const config = buildPublishableConfig(title);
  const created = await serviceClient()
    .from("events")
    .insert({ name: title, slug: config.event.slug, type: "event", template: "basic-event-v1", status: "draft", draft_config: config })
    .select("id")
    .single();
  expect(created.error).toBeNull();
  return { id: created.data!.id as string, slug: config.event.slug };
}

test.describe("published isolation", () => {
  test("draft edits after publish leave the public page untouched", async ({ page, browser }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "aislamiento");
    const publishedHero = `Publicado ${runId}`;
    const draftHero = `DRAFT-MODIFICADO-${runId}`;
    const event = await seedDraftEvent(title);

    try {
      await loginAsAdmin(page);
      await page.goto(`/admin/events/${event.id}/edit`);
      await expect(page.getByTestId("editor-shell")).toBeVisible();

      // Fill the hero → save → publish
      await page.getByRole("button", { name: "Hero", exact: true }).click();
      await page.getByLabel("Título", { exact: true }).fill(publishedHero);
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");
      await page.getByRole("button", { name: "Publicar" }).click();
      await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");

      // Now modify the DRAFT (do not publish again)
      await page.getByLabel("Título", { exact: true }).fill(draftHero);
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");

      // Anonymous context sees the PUBLISHED hero, never the draft change
      const anonContext = await browser.newContext();
      const anonPage = await anonContext.newPage();
      try {
        await anonPage.goto(`/${event.slug}`);
        await expect(anonPage.getByText(publishedHero, { exact: true })).toBeVisible();
        await expect(anonPage.getByText(draftHero, { exact: true })).toHaveCount(0);
      } finally {
        await anonContext.close();
      }
    } finally {
      expect((await serviceClient().from("events").delete().eq("id", event.id)).error).toBeNull();
    }
  });

  test("a never-published slug 404s for anonymous visitors", async ({ browser }) => {
    const event = await seedDraftEvent(eventTitle(makeRunId(), "nunca-publicado"));

    // Anonymous (cookie-less) context → 404
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    try {
      const resp = await anonPage.goto(`/${event.slug}`);
      expect(resp?.status()).toBe(404);
      await expect(anonPage.getByText("This page could not be found.")).toBeVisible();
    } finally {
      await anonContext.close();
      expect((await serviceClient().from("events").delete().eq("id", event.id)).error).toBeNull();
    }
  });
});
