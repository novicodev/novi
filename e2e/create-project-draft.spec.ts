import { expect, test } from "@playwright/test";
import { makeRunId } from "./helpers/naming";
import { generateSlug } from "../src/lib/slug";

/**
 * WU-5 project-draft flow (sprint1-sales-machine): the public sales form at
 * /request creates customer+order+project(draft)+event(draft) via the
 * createProjectDraft Server Action; the success view shows the generated slug,
 * and that slug 404s while the project is a draft (private-first — WU-6 will
 * make published projects resolve; collision/legacy assertions are deferred to
 * WU-7 per the apply slice).
 */
test.describe("project draft flow", () => {
  test("public form creates a draft project; the draft slug 404s", async ({ page }) => {
    const runId = makeRunId();
    const name = `E2E ${runId}`;
    const email = `e2e-${runId}@example.com`;
    const expectedSlug = generateSlug(`${name} boda`);

    await page.goto("/request");

    await page.getByLabel("Tu nombre completo", { exact: true }).fill(name);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByTestId("package-select").selectOption({ index: 1 }); // Básico
    await page.getByTestId("template-select").selectOption({ index: 1 }); // Basic Event

    // The minimal InvitationConfig builder bootstraps from the template defaultConfig
    await page.getByLabel("Título principal", { exact: true }).fill(`Boda ${runId}`);

    await page.getByRole("button", { name: "Crear proyecto" }).click();

    await expect(page.getByTestId("draft-success")).toBeVisible();
    await expect(page.getByTestId("draft-slug")).toHaveText(`/${expectedSlug}`);

    // Private-first: a draft project is never served publicly → 404
    const resp = await page.goto(`/${expectedSlug}`);
    expect(resp?.status()).toBe(404);
    await expect(page.getByText("This page could not be found.")).toBeVisible();
  });
});