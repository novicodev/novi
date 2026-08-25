import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * @characterization CHAR-002 — an anonymous visitor RECEIVES `draft_config`
 * in the editor route payload of a published event (finding CONFIRMED).
 *
 * Hallazgo original (exploration §F): `edit/page.tsx` renderizaba el editor
 * sin gate y la policy anon permitía SELECT row-level de eventos publicados.
 * Mitigación parcial ya aterrizada: el gate fail-closed `requireAdmin()` del
 * route group (admin) devuelve **status 404** y no renderiza el shell del
 * editor. SIN EMBARGO (E2E verificado, 4/4 observaciones): la página hija
 * sigue ejecutándose y su payload RSC — que incluye `eventMeta` +
 * `initialConfig` con `draft_config` — se emite en el body del response 404
 * (carrera de streaming layout-async/page-async). El DOM no muestra el
 * editor, pero el HTML contiene el config completo del borrador.
 *
 * Fix futuro: gate en la propia página (o column-level security / dejar de
 * streamear children tras notFound del layout). Al aterrizar, ESTE test debe
 * revertirse conscientemente: las aserciones de "leak presente" se invierten
 * a "ausente". Ver requirement "Characterization Tests Pin Known Findings"
 * en openspec/specs/test-safety-net/spec.md (CHAR-001 vive en integración,
 * PR3).
 */
test.describe("CHAR-002 characterization", () => {
  test("404 gate shell still streams draft_config to anonymous visitors", async ({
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
      // Mitigation present: the gate returns a 404 shell…
      expect(resp?.status()).toBe(404);
      await expect(anonPage.getByTestId("editor-shell")).toHaveCount(0);
      // …but the streamed HTML still carries the draft_config payload.
      // Pinned current behavior — revert consciously when the fix lands.
      await expect(async () => {
        expect(await anonPage.content()).toContain(draftMarker);
      }).toPass({ timeout: 10_000 });
    } finally {
      await anonContext.close();
    }
  });
});