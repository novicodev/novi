import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { makeRunId, eventTitle } from "./helpers/naming";
import { generateSlug } from "../src/lib/slug";

/**
 * R5 critical flow (task 2.3): crear → editar → guardar → publicar.
 * - Title uses the E2E-{runId}-{caso} convention (D9) so re-runs never clash.
 * - Mount waits on the editor-shell testid (D7) — no coupling to internal copy.
 * - Toast assertions read text INSIDE toast-message (D7) — auto-wait, no races.
 * - Publish gating: the button is disabled until event.date + hero.title are
 *   set (hasPublishableChanges); saving must precede publish because
 *   publishEvent reads draft_config from the DB.
 */
test.describe("critical flow", () => {
  test("create → edit → save → publish a valid invitation", async ({ page }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "caso1");

    await loginAsAdmin(page);

    // Create the event (draft)
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByRole("button", { name: "Crear" }).click();

    // Editor mounts (async hydration) — anchor on the contract testid
    const shell = page.getByTestId("editor-shell");
    await expect(shell).toBeVisible();

    // Gating: no date + no hero title yet → Publish is disabled
    const publish = page.getByRole("button", { name: "Publicar" });
    await expect(publish).toBeDisabled();

    // Fill a valid date (Información tab is the default)
    await page.getByLabel("Fecha", { exact: true }).fill("2026-12-31");

    // Hero title (Hero tab) — second publishable requirement
    await page.getByRole("button", { name: "Hero", exact: true }).click();
    await page
      .getByLabel("Título", { exact: true })
      .fill(`Bienvenidos a ${title}`);

    // Gating lifts once both publishable fields are set
    await expect(publish).toBeEnabled();

    // Save draft (persists to DB so publishEvent reads a valid draft_config)
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");

    // Publish — atomic draft → published
    await publish.click();
    await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");

    // The public page now serves the published config at the derived slug
    const slug = generateSlug(title);
    await page.goto(`/${slug}`);
    await expect(page.getByText(`Bienvenidos a ${title}`, { exact: true })).toBeVisible();
  });

  test("create → edit → save → publish an elegante-v1 invitation (third template)", async ({ page }) => {
    const runId = makeRunId();
    const title = eventTitle(runId, "caso2");

    await loginAsAdmin(page);

    // Create the event (draft), selecting the template by VALUE — never by
    // label text (labels are registry data and could drift).
    await page.getByRole("button", { name: "+ Crear evento" }).click();
    await page.getByPlaceholder("Nombre del evento").fill(title);
    await page.getByLabel("Template").selectOption("elegante-v1");
    await page.getByRole("button", { name: "Crear" }).click();

    // Editor mounts (async hydration) — anchor on the contract testid
    const shell = page.getByTestId("editor-shell");
    await expect(shell).toBeVisible();

    // Gating: no date + no hero title yet → Publish is disabled
    const publish = page.getByRole("button", { name: "Publicar" });
    await expect(publish).toBeDisabled();

    // Fill a valid date (Información tab is the default)
    await page.getByLabel("Fecha", { exact: true }).fill("2026-12-31");

    // Hero title (Hero tab) — second publishable requirement
    await page.getByRole("button", { name: "Hero", exact: true }).click();
    await page
      .getByLabel("Título", { exact: true })
      .fill(`Bienvenidos a ${title}`);

    // Gating lifts once both publishable fields are set
    await expect(publish).toBeEnabled();

    // Save draft (persists to DB so publishEvent reads a valid draft_config)
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await expect(page.getByTestId("toast-message")).toContainText("Guardado ✓");

    // Publish — atomic draft → published
    await publish.click();
    await expect(page.getByTestId("toast-message")).toContainText("¡Publicado ✓!");

    // The public page serves the third template at the derived slug — no 404
    const slug = generateSlug(title);
    await page.goto(`/${slug}`);
    await expect(page.getByText(`Bienvenidos a ${title}`, { exact: true })).toBeVisible();
  });
});