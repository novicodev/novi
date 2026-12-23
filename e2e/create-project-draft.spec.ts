import { expect, test } from "@playwright/test";

/**
 * DEPRECATED (ADR-0011): el wizard público que creaba el borrador en /request
 * fue reemplazado por RequestForm → service_request. El wizard declarativo ahora
 * es privado en /start/:token (ver private-request-onboarding.spec.ts).
 *
 * Se mantiene un smoke test mínimo de que /request no expone el wizard público.
 */
test.describe("public wizard draft flow (deprecated)", () => {
  test("request page shows RequestForm not the wizard", async ({ page }) => {
    await page.goto("/request?family=rosa-ceremonial&variant=tul-floral&configured=1");
    await expect(page.getByRole("heading", { name: /Solicita tu invitación/i })).toBeVisible();
    await expect(page.getByTestId("type-screen")).toHaveCount(0);
    await expect(page.getByTestId("wizard-shell")).toHaveCount(0);
    await expect(page.getByTestId("wizard-milestones")).toHaveCount(0);
  });

  test.skip("wizard submits a request and confirms the next steps (deprecated public wizard)", async () => {});
  test.skip("wizard follows the registered boda branch and rejoins at Información", async () => {});
  test.skip("changes the decisive answer, clears stale branch data, and reviews the intimate route", async () => {});
});
