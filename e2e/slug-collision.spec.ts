import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";

/**
 * D10 / public-invitation L107 slug collision (task 2.7).
 * Two creations with the same title: the second one hits the events UNIQUE
 * slug index and createEvent returns code SLUG_TAKEN, surfaced in the UI as
 * the inline error "Slug already taken". The spec accepts this observable
 * path (the D10 alternative — a suffixed public URL — is not what the app
 * does; no deferral needed since the message IS observable).
 */
test.describe("slug collision", () => {
  test("duplicate title shows SLUG_TAKEN instead of a second event", async ({ page }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "colision");

    await loginAsAdmin(page);

    // First creation succeeds and lands in the editor
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();
    await expect(page.getByTestId("editor-shell")).toBeVisible();

    // Back to the list and create the SAME title again
    await page.goto("/admin/events");
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();

    // SLUG_TAKEN is observable: inline error, no navigation
    await expect(page.getByText("Slug already taken", { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/events$/);
  });
});