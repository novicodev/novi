import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * CHAR-002 fixed regression — an anonymous visitor NO LONGER receives
 * `draft_config` in the editor route payload of a published event.
 *
 * Hallazgo original (exploration §F): `edit/page.tsx` renderizaba el editor
 * sin gate y la policy anon permitía SELECT row-level de eventos publicados;
 * el payload RSC del 404 (carrera layout-async/page-async) contenía
 * `eventMeta` + `initialConfig` con `draft_config`. Resuelto por
 * fix-char002-draft-leak (2026-08-24) en dos capas: (1) revoke column-level
 * de `draft_config` a anon (migración 20260824000006) y (2) gate
 * `getAuthorizedClient()` antes del fetch en `edit/page.tsx` (defensa en
 * profundidad). Este test es la INVERSIÓN consciente del pin: las aserciones
 * de "leak presente" pasan a "ausente". Ver requirement "Characterization
 * Tests Pin Known Findings" en openspec/specs/test-safety-net/spec.md.
 */
test.describe("CHAR-002 fixed regression", () => {
  test("404 gate no longer streams draft_config to anonymous visitors", async ({
    page,
    browser,
  }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "char002");
    const draftMarker = `DRAFT-CHAR002-${runId}`;

    // Admin: create + publish an event, then plant a distinctive draft marker
    await loginAsAdmin(page);
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();
    await expect(page.getByTestId("editor-shell")).toBeVisible();
    const editorUrl = page.url();

    await page.getByLabel("Fecha", { exact: true }).fill("2026-12-31");
    await page.getByRole("button", { name: "Hero", exact: true }).click();
    await page.getByLabel("Título", { exact: true }).fill(`Publicado ${runId}`);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");
    await page.getByRole("button", { name: "Publicar" }).click();
    await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");
    await page.getByLabel("Título", { exact: true }).fill(draftMarker);
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");

    // Anonymous (cookie-less) hits the editor URL of the published event
    const anonContext = await browser.newContext();
    const anonPage = await anonContext.newPage();
    try {
      const resp = await anonPage.goto(editorUrl);
      // Gate keeps returning a 404 shell…
      expect(resp?.status()).toBe(404);
      await expect(anonPage.getByTestId("editor-shell")).toHaveCount(0);
      // …and the streamed HTML must NOT carry the draft_config payload
      // anymore (inverted pin — CHAR-002 fixed). Same 10s toPass budget to
      // let the stream settle before asserting absence.
      await expect(async () => {
        expect(await anonPage.content()).not.toContain(draftMarker);
      }).toPass({ timeout: 10_000 });
    } finally {
      await anonContext.close();
    }
  });
});