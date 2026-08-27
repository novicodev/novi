import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * Multi-issue save-error surfacing (spec: invitation-editor — "All issues
 * shown in UI [E]"). ISOLATED spec file (same convention as
 * corrupt-draft-config.spec.ts): the 4 protected editor specs stay untouched.
 *
 * GIVEN an editor session where two fields violate schema maxima
 * WHEN the user saves (updateDraftConfig returns structured issues[])
 * THEN the toast lists EVERY validation issue with its field path — never
 * only issues[0].message — and isDirty remains true (no state loss).
 *
 * Toast-failure messages persist (no auto-clear on the failure path), so this
 * spec is immune to the documented server-action latency flake class; the
 * assertions below still use a 10s window defensively.
 */
test.describe("multi-issue save errors", () => {
  test("failed save lists every validation issue with its field path", async ({
    page,
  }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "errores");

    await loginAsAdmin(page);

    // Create the draft event — the editor mounts directly.
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear", exact: true }).click();
    const shell = page.getByTestId("editor-shell");
    await expect(shell).toBeVisible();

    // Break TWO editable fields beyond their schema maxima (Información tab):
    // event.description (max 500) and location.name (max 100) — the save must
    // fail with BOTH issues (Zod reports event.* before location.*).
    await page.getByLabel("Descripción", { exact: true }).fill("d".repeat(501));
    await page
      .getByLabel("Nombre del lugar", { exact: true })
      .fill("l".repeat(101));

    await page.getByRole("button", { name: "Guardar", exact: true }).click();

    // EVERY issue is listed with its field path — the presence of the SECOND
    // issue's path proves the UI did not stop at issues[0].message.
    const toast = page.getByTestId("toast-message");
    await expect(toast).toContainText("event.description", { timeout: 10_000 });
    await expect(toast).toContainText("location.name");

    // isDirty remains true — the "sin guardar" marker stays visible.
    await expect(page.getByText("sin guardar")).toBeVisible();
  });
});
