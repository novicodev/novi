import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";
import { generateSlug } from "../src/lib/slug";

/**
 * R5 "Published isolation and 404" (task 2.4):
 * - After publishing, modifying the DRAFT must NOT change what anonymous
 *   visitors see at /{slug} — only published_config is served.
 * - A slug that was never published 404s for anonymous visitors.
 * Anonymous checks always run in a cookie-less context (the admin page holds
 * the session cookie).
 */
test.describe("published isolation", () => {
  test("draft edits after publish leave the public page untouched", async ({ page, browser }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "aislamiento");
    const publishedHero = `Publicado ${runId}`;
    const draftHero = `DRAFT-MODIFICADO-${runId}`;

    await loginAsAdmin(page);

    // Create → fill publishable fields → save → publish
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();
    const shell = page.getByTestId("editor-shell");
    await expect(shell).toBeVisible();

    await page.getByLabel("Fecha", { exact: true }).fill("2026-12-31");
    await page.getByRole("button", { name: "Hero", exact: true }).click();
    await page.getByLabel("Título", { exact: true }).fill(publishedHero);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");
    await page.getByRole("button", { name: "Publicar" }).click();
    await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");

    const slug = generateSlug(title);

    // Now modify the DRAFT (do not publish again)
    await page.getByLabel("Título", { exact: true }).fill(draftHero);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");

    // Anonymous context sees the PUBLISHED hero, never the draft change
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    try {
      await anonPage.goto(`/${slug}`);
      await expect(anonPage.getByText(publishedHero, { exact: true })).toBeVisible();
      await expect(anonPage.getByText(draftHero, { exact: true })).toHaveCount(0);
    } finally {
      await anonContext.close();
    }
  });

  test("a never-published slug 404s for anonymous visitors", async ({ page, browser }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "nunca-publicado");

    await loginAsAdmin(page);

    // Create a DRAFT-only event and leave it unpublished
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();
    await expect(page.getByTestId("editor-shell")).toBeVisible();

    const slug = generateSlug(title);

    // Anonymous (cookie-less) context → 404
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    try {
      const resp = await anonPage.goto(`/${slug}`);
      expect(resp?.status()).toBe(404);
      await expect(
        anonPage.getByText("This page could not be found."),
      ).toBeVisible();
    } finally {
      await anonContext.close();
    }
  });
});